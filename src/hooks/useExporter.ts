import { useCallback, useRef, useState, type RefObject } from 'react';
import {
  canvasToBlob,
  loadImageElement,
  renderHighResCanvas,
} from '../engine/canvasRenderer';
import { resolveItemFrameSettings } from '../engine/layout';
import {
  crc32,
  createZipBlob,
  getUniqueFramedFilename,
  triggerBlobDownload,
  type ZipEntry,
} from '../engine/zip';
import type {
  BatchItem,
  BatchItemStatus,
  BatchProgressState,
  ExportSettings,
  FrameSettings,
  LoadedImageState,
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getPreviewRef(previewOuterRef: RefObject<HTMLDivElement | null>): number {
  const el = previewOuterRef.current;
  if (!el) return 500;
  return Math.min(Math.max(el.clientWidth || 500, el.clientHeight || 500), 500);
}

export function useExporter() {
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<BatchProgressState>(INITIAL_PROGRESS);
  const isExportingRef = useRef(false);
  const cancelRequestedRef = useRef(false);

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
      previewOuterRef: RefObject<HTMLDivElement | null>,
    ) => {
      if (isExportingRef.current || !loadedImage.element) return;

      isExportingRef.current = true;
      setIsExporting(true);

      await delay(100);
      try {
        if (document.fonts?.ready) {
          await document.fonts.ready;
        }
        const previewRef = getPreviewRef(previewOuterRef);
        const canvas = renderHighResCanvas(loadedImage.element, frameSettings, previewRef);

        const mimeType = exportSettings.exportFormat;
        const extension = mimeType === 'image/png' ? 'png' : 'jpg';
        const dotIdx = loadedImage.name.lastIndexOf('.');
        const rawName = (dotIdx > 0 ? loadedImage.name.substring(0, dotIdx) : loadedImage.name) || 'image';
        const outFilename = `${rawName}_framed.${extension}`;

        const qualityVal = exportSettings.exportQuality / 100;
        const blob = await canvasToBlob(canvas, mimeType, qualityVal);
        canvas.width = 0;
        canvas.height = 0;
        triggerBlobDownload(blob, outFilename);
      } catch (err) {
        console.error('Error rendering image: ', err);
        alert('An error occurred during rendering. Try reduction in image sizing.');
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
      previewOuterRef: RefObject<HTMLDivElement | null>,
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
          ? `Retrying ${total} failed ${total === 1 ? 'image' : 'images'}.`
          : `Starting batch export of ${total} images.`,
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

      const previewRef = getPreviewRef(previewOuterRef);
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
        previewRef,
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
                    const canvas = renderHighResCanvas(img, itemSettings, previewRef);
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
                    const msg = err instanceof Error && err.message ? err.message : 'Failed to render image';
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

              renderHighResCanvas(sourceImg, itemSettings, previewRef, sharedCanvas);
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
              const msg = err instanceof Error && err.message ? err.message : 'Failed to render image';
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
              ? `Exported ${succeededCount} of ${total} images in ${elapsedSec}s (${errorCount} failed).`
              : `Batch complete! Exported ${succeededCount} framed ${
                  succeededCount === 1 ? 'image' : 'images'
                } in ${elapsedSec}s.`;
          setProgress((prev) => ({ ...prev, label: summary, liveStatus: summary }));
        } else {
          const failMsg = 'Batch export failed for all queued images.';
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

  return {
    isExporting,
    progress,
    resetProgress,
    cancelBatchExport,
    exportSingle,
    exportBatch,
  };
}
