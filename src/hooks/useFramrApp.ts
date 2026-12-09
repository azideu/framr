import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_EXPORT_SETTINGS,
  DEFAULT_FRAME_SETTINGS,
  PRESETS,
  PRESET_BASE_RESET,
  SAMPLES,
  type SamplePhoto,
} from '../constants/framr';
import { loadImageElement } from '../engine/canvasRenderer';
import { ThumbnailGenerator } from '../engine/thumbnailGenerator';
import type {
  AppMode,
  BatchItem,
  BatchItemStatus,
  ExportSettings,
  FrameSettings,
  LoadedImageState,
  PresetId,
  SingleImageMeta,
} from '../types/framr';

const INITIAL_SINGLE_META: SingleImageMeta = {
  file: null,
  src: SAMPLES[0].src,
  isObjectUrl: false,
  name: SAMPLES[0].name,
  sampleId: SAMPLES[0].id,
};

export function useFramrApp(isExporting: boolean, onResetProgress?: () => void) {
  const [mode, setModeState] = useState<AppMode>('single');
  const [frameSettings, setFrameSettings] = useState<FrameSettings>(DEFAULT_FRAME_SETTINGS);
  const [exportSettings, setExportSettings] = useState<ExportSettings>(DEFAULT_EXPORT_SETTINGS);
  const [singleImageMeta, setSingleImageMeta] = useState<SingleImageMeta>(INITIAL_SINGLE_META);
  const [hasCustomSingleImage, setHasCustomSingleImage] = useState(false);
  const [batchItems, setBatchItems] = useState<BatchItem[]>([]);
  const [activeBatchIndex, setActiveBatchIndex] = useState(-1);
  const [loadedImage, setLoadedImage] = useState<LoadedImageState>({
    element: null,
    src: SAMPLES[0].src,
    name: SAMPLES[0].name,
    width: 0,
    height: 0,
  });

  const isExportingRef = useRef(isExporting);
  isExportingRef.current = isExporting;

  const modeRef = useRef(mode);
  modeRef.current = mode;

  const singleImageMetaRef = useRef(singleImageMeta);
  singleImageMetaRef.current = singleImageMeta;

  const hasCustomSingleImageRef = useRef(hasCustomSingleImage);
  hasCustomSingleImageRef.current = hasCustomSingleImage;

  const batchItemsRef = useRef(batchItems);
  batchItemsRef.current = batchItems;

  const activeBatchIndexRef = useRef(activeBatchIndex);
  activeBatchIndexRef.current = activeBatchIndex;

  const loadedImageRef = useRef(loadedImage);
  loadedImageRef.current = loadedImage;

  const nextBatchItemIdRef = useRef(1);
  const loadRequestSeqRef = useRef(0);

  const thumbnailGeneratorRef = useRef<ThumbnailGenerator | null>(null);
  if (!thumbnailGeneratorRef.current) {
    thumbnailGeneratorRef.current = new ThumbnailGenerator({
      isItemStillPresent: (id) => batchItemsRef.current.some((item) => item.id === id),
      onThumbnailReady: (id, thumbUrl) => {
        setBatchItems((prev) =>
          prev.map((item) => (item.id === id ? { ...item, thumbUrl } : item)),
        );
      },
    });
  }

  const loadImage = useCallback((src: string, name: string) => {
    const reqId = ++loadRequestSeqRef.current;
    loadImageElement(src)
      .then((img) => {
        if (reqId !== loadRequestSeqRef.current) return;
        setLoadedImage({
          element: img,
          src,
          name,
          width: img.width,
          height: img.height,
        });
      })
      .catch(() => {
        if (reqId !== loadRequestSeqRef.current) return;
        alert('Failed to load image. If importing from local directory, ensure it is a valid format.');
      });
  }, []);

  // Load initial sample image on mount
  useEffect(() => {
    loadImage(SAMPLES[0].src, SAMPLES[0].name);
  }, [loadImage]);

  // Revoke any remaining object URLs on unmount
  useEffect(() => {
    return () => {
      thumbnailGeneratorRef.current?.clear();
      const single = singleImageMetaRef.current;
      if (single.isObjectUrl) {
        URL.revokeObjectURL(single.src);
      }
      for (const item of batchItemsRef.current) {
        if (item.isObjectUrl) URL.revokeObjectURL(item.src);
        if (item.thumbUrl) URL.revokeObjectURL(item.thumbUrl);
      }
    };
  }, []);

  const updateSingleMeta = useCallback((meta: SingleImageMeta, isCustom: boolean) => {
    const prev = singleImageMetaRef.current;
    if (prev.isObjectUrl && prev.src !== meta.src) {
      URL.revokeObjectURL(prev.src);
    }
    singleImageMetaRef.current = meta;
    hasCustomSingleImageRef.current = isCustom;
    setSingleImageMeta(meta);
    setHasCustomSingleImage(isCustom);
  }, []);

  const selectBatchItem = useCallback(
    (index: number, overrideItems?: BatchItem[]) => {
      const items = overrideItems ?? batchItemsRef.current;
      if (index < 0 || index >= items.length) return;
      activeBatchIndexRef.current = index;
      setActiveBatchIndex(index);
      const item = items[index];
      loadImage(item.src, item.name);
    },
    [loadImage],
  );

  const setMode = useCallback(
    (newMode: AppMode, options?: { skipSeed?: boolean }) => {
      if (isExportingRef.current) return;
      modeRef.current = newMode;
      setModeState(newMode);

      if (newMode === 'batch') {
        let nextItems = batchItemsRef.current;
        let nextActiveIdx = activeBatchIndexRef.current;

        if (!options?.skipSeed && nextItems.length === 0 && hasCustomSingleImageRef.current) {
          const meta = singleImageMetaRef.current;
          const clonedSrc = meta.file ? URL.createObjectURL(meta.file) : meta.src;
          const seededItem: BatchItem = {
            id: nextBatchItemIdRef.current++,
            file: meta.file,
            src: clonedSrc,
            thumbUrl: null,
            isObjectUrl: Boolean(meta.file),
            name: meta.name,
            status: 'idle',
          };
          nextItems = [seededItem];
          nextActiveIdx = 0;
          batchItemsRef.current = nextItems;
          setBatchItems(nextItems);
          if (seededItem.file) {
            thumbnailGeneratorRef.current?.enqueue([seededItem]);
          }
        }

        if (nextItems.length > 0) {
          if (nextActiveIdx < 0 || nextActiveIdx >= nextItems.length) {
            nextActiveIdx = 0;
          }
          selectBatchItem(nextActiveIdx, nextItems);
        }
      } else {
        onResetProgress?.();
        const meta = singleImageMetaRef.current;
        if (meta && loadedImageRef.current.name !== meta.name) {
          loadImage(meta.src, meta.name);
        }
      }
    },
    [loadImage, onResetProgress, selectBatchItem],
  );

  const handleFilesImport = useCallback(
    (fileList: FileList | File[]) => {
      if (isExportingRef.current) return;
      const validFiles = Array.from(fileList).filter(
        (file) => file.type && file.type.startsWith('image/'),
      );
      if (validFiles.length === 0) {
        alert('Please upload valid image files (JPEG, PNG, WebP).');
        return;
      }

      if (modeRef.current === 'single' && validFiles.length === 1) {
        const file = validFiles[0];
        const objectUrl = URL.createObjectURL(file);
        updateSingleMeta(
          { file, src: objectUrl, isObjectUrl: true, name: file.name, sampleId: null },
          true,
        );
        loadImage(objectUrl, file.name);
        return;
      }

      if (modeRef.current === 'single') {
        setMode('batch', { skipSeed: true });
      }

      const firstNewIndex = batchItemsRef.current.length;
      const newlyAdded: BatchItem[] = validFiles.map((file) => ({
        id: nextBatchItemIdRef.current++,
        file,
        src: URL.createObjectURL(file),
        thumbUrl: null,
        isObjectUrl: true,
        name: file.name,
        status: 'idle',
      }));

      const nextItems = [...batchItemsRef.current, ...newlyAdded];
      batchItemsRef.current = nextItems;
      setBatchItems(nextItems);

      if (activeBatchIndexRef.current === -1 || firstNewIndex === 0) {
        selectBatchItem(firstNewIndex, nextItems);
      }

      thumbnailGeneratorRef.current?.enqueue(newlyAdded);
    },
    [loadImage, selectBatchItem, setMode, updateSingleMeta],
  );

  const selectSample = useCallback(
    (sample: SamplePhoto) => {
      if (isExportingRef.current) return;

      if (modeRef.current === 'batch') {
        const idx = batchItemsRef.current.length;
        const newItem: BatchItem = {
          id: nextBatchItemIdRef.current++,
          file: null,
          src: sample.src,
          thumbUrl: null,
          isObjectUrl: false,
          name: sample.name,
          status: 'idle',
        };
        const nextItems = [...batchItemsRef.current, newItem];
        batchItemsRef.current = nextItems;
        setBatchItems(nextItems);
        selectBatchItem(idx, nextItems);
      } else {
        updateSingleMeta(
          { file: null, src: sample.src, isObjectUrl: false, name: sample.name, sampleId: sample.id },
          false,
        );
        loadImage(sample.src, sample.name);
      }
    },
    [loadImage, selectBatchItem, updateSingleMeta],
  );

  const loadSampleBatch = useCallback(() => {
    if (isExportingRef.current) return;
    const startIdx = batchItemsRef.current.length;
    const newItems: BatchItem[] = SAMPLES.map((sample) => ({
      id: nextBatchItemIdRef.current++,
      file: null,
      src: sample.src,
      thumbUrl: null,
      isObjectUrl: false,
      name: sample.name,
      status: 'idle',
    }));
    const nextItems = [...batchItemsRef.current, ...newItems];
    batchItemsRef.current = nextItems;
    setBatchItems(nextItems);
    selectBatchItem(startIdx, nextItems);
  }, [selectBatchItem]);

  const removeBatchItem = useCallback(
    (index: number) => {
      if (isExportingRef.current) return;
      const current = batchItemsRef.current;
      const removed = current[index];
      if (!removed) return;

      if (removed.isObjectUrl) URL.revokeObjectURL(removed.src);
      if (removed.thumbUrl) URL.revokeObjectURL(removed.thumbUrl);

      const nextItems = current.filter((_, i) => i !== index);
      batchItemsRef.current = nextItems;
      setBatchItems(nextItems);

      if (nextItems.length === 0) {
        activeBatchIndexRef.current = -1;
        setActiveBatchIndex(-1);
        return;
      }

      const nextActive =
        index <= activeBatchIndexRef.current
          ? Math.max(0, activeBatchIndexRef.current - 1)
          : activeBatchIndexRef.current;
      selectBatchItem(nextActive, nextItems);
    },
    [selectBatchItem],
  );

  const clearBatch = useCallback(() => {
    if (isExportingRef.current) return;
    for (const item of batchItemsRef.current) {
      if (item.isObjectUrl) URL.revokeObjectURL(item.src);
      if (item.thumbUrl) URL.revokeObjectURL(item.thumbUrl);
    }
    thumbnailGeneratorRef.current?.clear();
    batchItemsRef.current = [];
    activeBatchIndexRef.current = -1;
    setBatchItems([]);
    setActiveBatchIndex(-1);
    onResetProgress?.();
  }, [onResetProgress]);

  const updateBatchItemStatus = useCallback((id: number, status: BatchItemStatus) => {
    setBatchItems((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
  }, []);

  const resetBatchStatuses = useCallback(() => {
    setBatchItems((prev) => prev.map((item) => ({ ...item, status: 'idle' })));
  }, []);

  const updateFrameSetting = useCallback((patch: Partial<FrameSettings>) => {
    setFrameSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateExportSetting = useCallback((patch: Partial<ExportSettings>) => {
    setExportSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const applyPreset = useCallback((presetId: PresetId) => {
    const preset = PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setFrameSettings((prev) => ({
      ...prev,
      ...PRESET_BASE_RESET,
      ...preset.overrides,
    }));
  }, []);

  const resetToDefaults = useCallback(() => {
    setFrameSettings(DEFAULT_FRAME_SETTINGS);
  }, []);

  // Keyboard navigation in batch mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modeRef.current !== 'batch' || batchItemsRef.current.length <= 1) return;
      const tag = document.activeElement?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.key === 'ArrowLeft' && activeBatchIndexRef.current > 0) {
        e.preventDefault();
        selectBatchItem(activeBatchIndexRef.current - 1);
      } else if (
        e.key === 'ArrowRight' &&
        activeBatchIndexRef.current < batchItemsRef.current.length - 1
      ) {
        e.preventDefault();
        selectBatchItem(activeBatchIndexRef.current + 1);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectBatchItem]);

  return {
    mode,
    frameSettings,
    exportSettings,
    singleImageMeta,
    batchItems,
    activeBatchIndex,
    loadedImage,
    setMode,
    handleFilesImport,
    selectSample,
    loadSampleBatch,
    selectBatchItem,
    removeBatchItem,
    clearBatch,
    updateBatchItemStatus,
    resetBatchStatuses,
    updateFrameSetting,
    updateExportSetting,
    applyPreset,
    resetToDefaults,
  };
}
