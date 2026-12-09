import { useCallback, useRef, useState } from 'react';
import {
  canvasToBlob,
  drawCarouselSlide,
  loadImageElement,
  renderHighResCanvas,
} from '../engine/canvasRenderer';
import {
  CANONICAL_PREVIEW_REF,
  calculateCarouselExportDimensions,
  resolveItemFrameSettings,
} from '../engine/layout';
import {
  crc32,
  createZipBlob,
  getCarouselSlideFilename,
  getCarouselZipFilename,
  getUniqueFramedFilename,
  triggerBlobDownload,
  type ZipEntry,
} from '../engine/zip';
import type {
  BatchItem,
  BatchItemStatus,
  BatchProgressState,
  CarouselSettings,
  ExportSettings,
  FrameSettings,
  LoadedImageState,
  PhotoCaptionSource,
  WorkerRequest,
  WorkerResponse,
  WorkerRenderSettings,
} from '../types/framr';

const INITIAL_PROGRESS: BatchProgressState = {
  visible: false,
  label: 'Preparing batch...',
  completed: 0,
  total: 0,
  liveStatus: '',
  canCancel: false,
  cancelling: false,
};

export interface ExportNotifyPayload {
  kind: 'info' | 'success' | 'error';
  message: string;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function useExporter(onNotify?: (notice: ExportNotifyPayload) => void) {
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<BatchProgressState>(INITIAL_PROGRESS);
  const isExportingRef = useRef(false);
  const cancelRequestedRef = useRef(false);
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  const resetProgress = useCallback(() => {
    setProgress(INITIAL_PROGRESS);
  }, []);

  const cancelBatchExport = useCallback(() => {
    if (!isExportingRef.current) return;
    cancelRequestedRef.current = true;
    setProgress((prev) => ({
      ...prev,
      cancelling: true,
      label: 'Cancelling after current image...',
    }));
  }, []);

  const exportSingle = useCallback(
    async (
      loadedImage: LoadedImageState,
      frameSettings: FrameSettings,
      exportSettings: ExportSettings,
      captionSource?: PhotoCaptionSource,
    ) => {
      if (isExportingRef.current || !loadedImage.element) return;

      isExportingRef.current = true;
      setIsExporting(true);

      await delay(80);
      try {
        if (document.fonts?.ready) {
          await document.fonts.ready;
        }
        const canvas = renderHighResCanvas(
          loadedImage.element,
          frameSettings,
          CANONICAL_PREVIEW_REF,
          null,
          captionSource,
        );
        const outW = canvas.width;
        const outH = canvas.height;

        const mimeType = exportSettings.exportFormat;
        const extension = mimeType === 'image/png' ? 'png' : 'jpg';
        const dotIdx = loadedImage.name.lastIndexOf('.');
        const rawName =
          (dotIdx > 0 ? loadedImage.name.substring(0, dotIdx) : loadedImage.name) || 'image';
        const outFilename = `${rawName}_framed.${extension}`;

        const qualityVal = exportSettings.exportQuality / 100;
        const blob = await canvasToBlob(canvas, mimeType, qualityVal);
        canvas.width = 0;
        canvas.height = 0;
        triggerBlobDownload(blob, outFilename);
        onNotifyRef.current?.({
          kind: 'success',
          message: `Saved ${outFilename} · ${outW} × ${outH} px`,
        });
      } catch (err) {
        console.error('Error rendering image: ', err);
        onNotifyRef.current?.({
          kind: 'error',
          message: 'Unable to render this photo. Try exporting as JPEG or reducing source size.',
        });
      } finally {
        isExportingRef.current = false;
        setIsExporting(false);
      }
    },
    [],
  );

  const exportBatch = useCallback(
    async (
      batchItems: BatchItem[],
      frameSettings: FrameSettings,
      exportSettings: ExportSettings,
      onItemStatusChange: (id: number, status: BatchItemStatus, errorMessage?: string) => void,
      onResetStatuses: () => void,
      options?: { onlyFailed?: boolean },
    ) => {
      const targetItems = options?.onlyFailed
        ? batchItems.filter((item) => item.status === 'error')
        : batchItems;
      const total = targetItems.length;
      if (isExportingRef.current || total === 0) return;

      const startTime = performance.now();

      if (frameSettings.watermarkActive && document.fonts?.ready) {
        await document.fonts.ready;
      }

      cancelRequestedRef.current = false;
      isExportingRef.current = true;
      setIsExporting(true);
      if (!options?.onlyFailed) {
        onResetStatuses();
      }

      setProgress({
        visible: true,
        label: options?.onlyFailed ? 'Retrying failed exports...' : 'Starting batch export...',
        completed: 0,
        total,
        liveStatus: options?.onlyFailed
          ? `Retrying ${total} failed ${total === 1 ? 'photo' : 'photos'}.`
          : `Starting batch export of ${total} photos.`,
        canCancel: true,
        cancelling: false,
      });

      const mimeType = exportSettings.exportFormat;
      const extension = mimeType === 'image/png' ? 'png' : 'jpg';
      const qualityVal = exportSettings.exportQuality / 100;
      const usedNames = new Set<string>();
      const outFilenames = targetItems.map((item) =>
        getUniqueFramedFilename(item.name, extension, usedNames),
      );
      const zipEntries: (ZipEntry | undefined)[] = new Array(total);

      let completedCount = 0;
      let succeededCount = 0;
      let errorCount = 0;

      const buildWorkerSettings = (itemSettings: FrameSettings): WorkerRenderSettings => ({
        canvasRatio: itemSettings.canvasRatio,
        borderColor: itemSettings.borderColor,
        borderSize: itemSettings.borderSize,
        imageScale: itemSettings.imageScale,
        verticalOffset: itemSettings.verticalOffset,
        frameRounding: itemSettings.frameRounding,
        imageRounding: itemSettings.imageRounding,
        shadowBlur: itemSettings.shadowBlur,
        shadowOpacity: itemSettings.shadowOpacity,
        exportFormat: mimeType,
        exportQuality: exportSettings.exportQuality,
        previewRef: CANONICAL_PREVIEW_REF,
      });

      const canUseWorkers =
        typeof Worker !== 'undefined' &&
        typeof OffscreenCanvas !== 'undefined' &&
        typeof createImageBitmap !== 'undefined' &&
        !frameSettings.watermarkActive;

      let workers: Worker[] = [];
      let usedWorkerPool = false;

      try {
        if (canUseWorkers) {
          try {
            const poolSize = Math.min(Math.max(navigator.hardwareConcurrency || 4, 2), 6, total);
            for (let w = 0; w < poolSize; w++) {
              workers.push(
                new Worker(new URL('../engine/batchWorker.ts', import.meta.url), {
                  type: 'module',
                }),
              );
            }
            usedWorkerPool = true;
          } catch (workerErr) {
            console.warn(
              'Parallel worker pool unavailable, falling back to main-thread export:',
              workerErr,
            );
            for (const w of workers) w.terminate();
            workers = [];
          }
        }

        if (usedWorkerPool) {
          await new Promise<void>((resolvePool) => {
            let nextIdx = 0;
            let activeWorkers = workers.length;

            const finishPoolIfDone = () => {
              if (activeWorkers === 0) {
                resolvePool();
              }
            };

            const runNextOnWorker = async (worker: Worker) => {
              if (cancelRequestedRef.current || nextIdx >= total) {
                activeWorkers--;
                finishPoolIfDone();
                return;
              }

              const idx = nextIdx++;
              const item = targetItems[idx];
              const itemSettings = resolveItemFrameSettings(frameSettings, item);
              onItemStatusChange(item.id, 'processing');
              setProgress((prev) => ({
                ...prev,
                label: `Rendering ${completedCount + 1} of ${total}: ${item.name}`,
              }));

              let sourceBlob: Blob | null = item.file;
              if (!sourceBlob) {
                try {
                  const resp = await fetch(item.src);
                  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
                  sourceBlob = await resp.blob();
                } catch {
                  try {
                    const img = await loadImageElement(item.src);
                    const canvas = renderHighResCanvas(
                      img,
                      itemSettings,
                      CANONICAL_PREVIEW_REF,
                    );
                    const blob = await canvasToBlob(canvas, mimeType, qualityVal);
                    canvas.width = 1;
                    canvas.height = 1;

                    if (exportSettings.batchExportMode === 'zip') {
                      const data = new Uint8Array(await blob.arrayBuffer());
                      zipEntries[idx] = { name: outFilenames[idx], data, crc: crc32(data) };
                    } else {
                      triggerBlobDownload(blob, outFilenames[idx]);
                    }
                    onItemStatusChange(item.id, 'done');
                    succeededCount++;
                  } catch (err) {
                    const msg =
                      err instanceof Error && err.message ? err.message : 'Failed to render image';
                    console.error(`Failed to render batch item ${item.name}:`, err);
                    onItemStatusChange(item.id, 'error', msg);
                    errorCount++;
                  }
                  completedCount++;
                  setProgress((prev) => ({ ...prev, completed: completedCount }));
                  runNextOnWorker(worker);
                  return;
                }
              }

              if (cancelRequestedRef.current) {
                onItemStatusChange(item.id, 'idle');
                activeWorkers--;
                finishPoolIfDone();
                return;
              }

              worker.onmessage = (msgEvent: MessageEvent<WorkerResponse>) => {
                const res = msgEvent.data;
                if (cancelRequestedRef.current) {
                  onItemStatusChange(item.id, 'idle');
                  activeWorkers--;
                  finishPoolIfDone();
                  return;
                }

                if (res.ok) {
                  if (exportSettings.batchExportMode === 'zip') {
                    zipEntries[res.id] = {
                      name: outFilenames[res.id],
                      data: new Uint8Array(res.buffer),
                      crc: res.crc,
                    };
                  } else {
                    const outBlob = new Blob([res.buffer], { type: mimeType });
                    triggerBlobDownload(outBlob, outFilenames[res.id]);
                  }
                  onItemStatusChange(item.id, 'done');
                  succeededCount++;
                } else {
                  console.error(`Failed to render batch item ${item.name}:`, res.error);
                  onItemStatusChange(item.id, 'error', res.error);
                  errorCount++;
                }

                completedCount++;
                setProgress((prev) => ({ ...prev, completed: completedCount }));
                runNextOnWorker(worker);
              };

              worker.onerror = (err) => {
                console.error(`Worker error on ${item.name}:`, err);
                onItemStatusChange(item.id, 'error', err.message || 'Worker render error');
                errorCount++;
                completedCount++;
                setProgress((prev) => ({ ...prev, completed: completedCount }));
                activeWorkers--;
                finishPoolIfDone();
              };

              const req: WorkerRequest = {
                id: idx,
                blob: sourceBlob,
                settings: buildWorkerSettings(itemSettings),
              };
              worker.postMessage(req);
            };

            for (const worker of workers) {
              runNextOnWorker(worker);
            }
          });
        } else {
          // Fast Main-Thread Fallback (when watermark is active or Workers/OffscreenCanvas unavailable)
          const sharedCanvas = document.createElement('canvas');

          for (let i = 0; i < total; i++) {
            if (cancelRequestedRef.current) break;

            const item = targetItems[i];
            const itemSettings = resolveItemFrameSettings(frameSettings, item);
            onItemStatusChange(item.id, 'processing');
            setProgress((prev) => ({
              ...prev,
              label: `Rendering ${i + 1} of ${total}: ${item.name}`,
            }));

            await delay(0);

            let bitmap: ImageBitmap | null = null;
            try {
              let sourceImg: HTMLImageElement | ImageBitmap;
              if (item.file && typeof createImageBitmap === 'function') {
                bitmap = await createImageBitmap(item.file);
                sourceImg = bitmap;
              } else {
                sourceImg = await loadImageElement(item.src);
              }

              renderHighResCanvas(sourceImg, itemSettings, CANONICAL_PREVIEW_REF, sharedCanvas, {
                exif: item.exif,
                captionOverride: item.captionOverride,
              });
              if (bitmap) {
                bitmap.close();
                bitmap = null;
              }

              const blob = await canvasToBlob(sharedCanvas, mimeType, qualityVal);

              if (exportSettings.batchExportMode === 'zip') {
                const data = new Uint8Array(await blob.arrayBuffer());
                zipEntries[i] = {
                  name: outFilenames[i],
                  data,
                  crc: crc32(data),
                };
              } else {
                triggerBlobDownload(blob, outFilenames[i]);
                await delay(140);
              }

              onItemStatusChange(item.id, 'done');
              succeededCount++;
            } catch (err) {
              if (bitmap) {
                try {
                  bitmap.close();
                } catch {
                  // ignore
                }
              }
              const msg =
                err instanceof Error && err.message ? err.message : 'Failed to render image';
              console.error(`Failed to render batch item ${item.name}:`, err);
              onItemStatusChange(item.id, 'error', msg);
              errorCount++;
            }

            completedCount++;
            setProgress((prev) => ({ ...prev, completed: completedCount }));
          }

          sharedCanvas.width = 1;
          sharedCanvas.height = 1;
        }

        const elapsedSec = ((performance.now() - startTime) / 1000).toFixed(1);

        if (cancelRequestedRef.current) {
          const msg = `Batch cancelled (${succeededCount} of ${total} processed).`;
          setProgress((prev) => ({ ...prev, label: msg, liveStatus: msg }));
        } else if (succeededCount > 0) {
          if (exportSettings.batchExportMode === 'zip') {
            setProgress((prev) => ({
              ...prev,
              label: `Packaging ZIP (${succeededCount} files)...`,
            }));
            await delay(0);

            const now = new Date();
            const pad = (n: number) => String(n).padStart(2, '0');
            const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(
              now.getHours(),
            )}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
            const validEntries = zipEntries.filter((e): e is ZipEntry => Boolean(e));
            const zipBlob = createZipBlob(validEntries);
            const zipPrefix = options?.onlyFailed ? 'framr_retry' : 'framr_batch';
            triggerBlobDownload(zipBlob, `${zipPrefix}_${stamp}.zip`);
          }

          const summary =
            errorCount > 0
              ? `Exported ${succeededCount} of ${total} photos in ${elapsedSec}s (${errorCount} failed).`
              : `Batch complete! Exported ${succeededCount} framed ${
                  succeededCount === 1 ? 'photo' : 'photos'
                } in ${elapsedSec}s.`;
          setProgress((prev) => ({ ...prev, label: summary, liveStatus: summary }));
        } else {
          const failMsg = 'Batch export failed for all queued photos.';
          setProgress((prev) => ({ ...prev, label: failMsg, liveStatus: failMsg }));
        }
      } finally {
        for (const w of workers) w.terminate();
        cancelRequestedRef.current = false;
        isExportingRef.current = false;
        setIsExporting(false);
        setProgress((prev) => ({ ...prev, canCancel: false, cancelling: false }));
      }
    },
    [],
  );

  const exportCarousel = useCallback(
    async (
      loadedImage: LoadedImageState,
      frameSettings: FrameSettings,
      carouselSettings: CarouselSettings,
      exportSettings: ExportSettings,
    ) => {
      if (isExportingRef.current || !loadedImage.element) return;

      isExportingRef.current = true;
      setIsExporting(true);

      const dims = calculateCarouselExportDimensions(
        loadedImage.width,
        loadedImage.height,
        carouselSettings.slideRatio,
        carouselSettings.slideCount,
        frameSettings.borderSize,
      );

      if (dims.slideW <= 0 || dims.slideH <= 0) {
        isExportingRef.current = false;
        setIsExporting(false);
        return;
      }

      const mimeType = exportSettings.exportFormat;
      const extension = mimeType === 'image/png' ? 'png' : 'jpg';
      const qualityVal = exportSettings.exportQuality / 100;

      setProgress({
        visible: true,
        label: `Preparing ${dims.slideCount} carousel slides…`,
        completed: 0,
        total: dims.slideCount,
        liveStatus: `Preparing ${dims.slideCount} carousel slides.`,
        canCancel: false,
        cancelling: false,
      });

      await delay(60);

      const slideCanvas = document.createElement('canvas');
      slideCanvas.width = dims.slideW;
      slideCanvas.height = dims.slideH;
      const ctx = slideCanvas.getContext('2d');

      try {
        if (!ctx) {
          throw new Error('Unable to acquire 2D canvas context.');
        }

        const zipEntries: ZipEntry[] = [];
        for (let i = 0; i < dims.slideCount; i++) {
          const slideFilename = getCarouselSlideFilename(loadedImage.name, i + 1, extension);
          setProgress((prev) => ({
            ...prev,
            label: `Rendering slide ${i + 1} of ${dims.slideCount}…`,
            completed: i,
            liveStatus: `Rendering slide ${i + 1} of ${dims.slideCount}.`,
          }));
          await delay(0);

          drawCarouselSlide(
            ctx,
            loadedImage.element,
            loadedImage.width,
            loadedImage.height,
            i,
            dims,
            frameSettings,
            CANONICAL_PREVIEW_REF,
          );

          const blob = await canvasToBlob(slideCanvas, mimeType, qualityVal);
          if (exportSettings.batchExportMode === 'zip') {
            const data = new Uint8Array(await blob.arrayBuffer());
            zipEntries.push({ name: slideFilename, data, crc: crc32(data) });
          } else {
            triggerBlobDownload(blob, slideFilename);
            if (i < dims.slideCount - 1) {
              await delay(140);
            }
          }

          setProgress((prev) => ({
            ...prev,
            completed: i + 1,
          }));
        }

        if (exportSettings.batchExportMode === 'zip') {
          const zipName = getCarouselZipFilename(loadedImage.name, dims.slideCount);
          const zipBlob = createZipBlob(zipEntries);
          triggerBlobDownload(zipBlob, zipName);
          onNotifyRef.current?.({
            kind: 'success',
            message: `Saved ${zipName} · ${dims.slideCount} × ${dims.slideW} × ${dims.slideH} px`,
          });
        } else {
          onNotifyRef.current?.({
            kind: 'success',
            message: `Saved ${dims.slideCount} slides · ${dims.slideW} × ${dims.slideH} px each`,
          });
        }
      } catch (err) {
        console.error('Error exporting carousel slides: ', err);
        onNotifyRef.current?.({
          kind: 'error',
          message: 'Unable to render carousel slides. Try exporting as JPEG or reducing source size.',
        });
      } finally {
        slideCanvas.width = 0;
        slideCanvas.height = 0;
        isExportingRef.current = false;
        setIsExporting(false);
        setProgress(INITIAL_PROGRESS);
      }
    },
    [],
  );

  return {
    isExporting,
    progress,
    resetProgress,
    cancelBatchExport,
    exportSingle,
    exportCarousel,
    exportBatch,
  };
}
