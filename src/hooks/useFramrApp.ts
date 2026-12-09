import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_CAROUSEL_SETTINGS,
  DEFAULT_EXPORT_SETTINGS,
  DEFAULT_FRAME_SETTINGS,
  PRESETS,
  PRESET_BASE_RESET,
  SAMPLES,
  type SamplePhoto,
} from '../constants/framr';
import { loadImageElement } from '../engine/canvasRenderer';
import { parseExifFromFile } from '../engine/exif';
import {
  reorderArray,
  resolveItemFrameSettings,
  suggestCarouselSlideCount,
} from '../engine/layout';
import { ThumbnailGenerator } from '../engine/thumbnailGenerator';
import type {
  AppMode,
  AppToast,
  BatchExportMode,
  BatchItem,
  BatchItemOverrides,
  BatchItemStatus,
  BatchUndoState,
  CaptionLayout,
  CaptionManualOverride,
  CarouselSettings,
  CarouselSlideRatio,
  ExportFormat,
  ExportSettings,
  FrameSettings,
  LoadedImageState,
  MattingEditScope,
  PhotoCaptionSource,
  PresetId,
  SingleImageMeta,
  WatermarkFont,
  WatermarkPosition,
} from '../types/framr';

const INITIAL_SINGLE_META: SingleImageMeta = {
  file: null,
  src: SAMPLES[0].src,
  isObjectUrl: false,
  name: SAMPLES[0].name,
  sampleId: SAMPLES[0].id,
};

const UNDO_WINDOW_MS = 6000;
const TOAST_DURATION_MS = 5000;
const PREFS_STORAGE_KEY = 'framr.prefs.v1';

interface StoredPrefs {
  watermarkText?: string;
  watermarkFont?: WatermarkFont;
  watermarkPosition?: WatermarkPosition;
  captionLayout?: CaptionLayout;
  exifShowCamera?: boolean;
  exifShowLens?: boolean;
  exifShowExposure?: boolean;
  exifShowDate?: boolean;
  exportFormat?: ExportFormat;
  exportQuality?: number;
  batchExportMode?: BatchExportMode;
  carouselSlideRatio?: CarouselSlideRatio;
}

function loadStoredPrefs(): StoredPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const prefs: StoredPrefs = {};

    if (typeof parsed.watermarkText === 'string') {
      prefs.watermarkText = parsed.watermarkText;
    }
    if (
      parsed.watermarkFont === 'EB Garamond' ||
      parsed.watermarkFont === 'Inter' ||
      parsed.watermarkFont === 'Alex Brush'
    ) {
      prefs.watermarkFont = parsed.watermarkFont;
    }
    if (
      parsed.watermarkPosition === 'bottom-center' ||
      parsed.watermarkPosition === 'bottom-right' ||
      parsed.watermarkPosition === 'bottom-left'
    ) {
      prefs.watermarkPosition = parsed.watermarkPosition;
    }
    if (
      parsed.captionLayout === 'signature-only' ||
      parsed.captionLayout === 'exif-centered' ||
      parsed.captionLayout === 'split-gallery' ||
      parsed.captionLayout === 'exif-only'
    ) {
      prefs.captionLayout = parsed.captionLayout;
    }
    if (typeof parsed.exifShowCamera === 'boolean') {
      prefs.exifShowCamera = parsed.exifShowCamera;
    }
    if (typeof parsed.exifShowLens === 'boolean') {
      prefs.exifShowLens = parsed.exifShowLens;
    }
    if (typeof parsed.exifShowExposure === 'boolean') {
      prefs.exifShowExposure = parsed.exifShowExposure;
    }
    if (typeof parsed.exifShowDate === 'boolean') {
      prefs.exifShowDate = parsed.exifShowDate;
    }
    if (parsed.exportFormat === 'image/jpeg' || parsed.exportFormat === 'image/png') {
      prefs.exportFormat = parsed.exportFormat;
    }
    if (
      typeof parsed.exportQuality === 'number' &&
      parsed.exportQuality >= 70 &&
      parsed.exportQuality <= 100
    ) {
      prefs.exportQuality = Math.round(parsed.exportQuality);
    }
    if (parsed.batchExportMode === 'zip' || parsed.batchExportMode === 'individual') {
      prefs.batchExportMode = parsed.batchExportMode;
    }
    if (parsed.carouselSlideRatio === '4:5' || parsed.carouselSlideRatio === '1:1') {
      prefs.carouselSlideRatio = parsed.carouselSlideRatio;
    }
    return prefs;
  } catch {
    return {};
  }
}

interface PendingUndoSnapshot {
  items: BatchItem[];
  activeIndex: number;
  removedItems: BatchItem[];
  timerId: number;
}

interface PendingResetSnapshot {
  frameSettings: FrameSettings;
  carouselSettings: CarouselSettings;
  mattingScope: MattingEditScope;
  overridesById: Map<number, BatchItemOverrides>;
  captionsById: Map<number, CaptionManualOverride>;
  singleCaptionOverride?: CaptionManualOverride;
}

export interface SelectModifiers {
  shiftKey?: boolean;
  metaKey?: boolean;
  ctrlKey?: boolean;
}

function revokeBatchItemUrls(items: BatchItem[]): void {
  for (const item of items) {
    if (item.isObjectUrl) URL.revokeObjectURL(item.src);
    if (item.thumbUrl) URL.revokeObjectURL(item.thumbUrl);
  }
}

export function useFramrApp(isExporting: boolean, onResetProgress?: () => void) {
  const initialPrefs = useMemo(() => loadStoredPrefs(), []);

  const [mode, setModeState] = useState<AppMode>('single');
  const [frameSettings, setFrameSettings] = useState<FrameSettings>(() => ({
    ...DEFAULT_FRAME_SETTINGS,
    ...(initialPrefs.watermarkText !== undefined
      ? { watermarkText: initialPrefs.watermarkText }
      : {}),
    ...(initialPrefs.watermarkFont !== undefined
      ? { watermarkFont: initialPrefs.watermarkFont }
      : {}),
    ...(initialPrefs.watermarkPosition !== undefined
      ? { watermarkPosition: initialPrefs.watermarkPosition }
      : {}),
    ...(initialPrefs.captionLayout !== undefined
      ? { captionLayout: initialPrefs.captionLayout }
      : {}),
    ...(initialPrefs.exifShowCamera !== undefined
      ? { exifShowCamera: initialPrefs.exifShowCamera }
      : {}),
    ...(initialPrefs.exifShowLens !== undefined
      ? { exifShowLens: initialPrefs.exifShowLens }
      : {}),
    ...(initialPrefs.exifShowExposure !== undefined
      ? { exifShowExposure: initialPrefs.exifShowExposure }
      : {}),
    ...(initialPrefs.exifShowDate !== undefined
      ? { exifShowDate: initialPrefs.exifShowDate }
      : {}),
  }));
  const [exportSettings, setExportSettings] = useState<ExportSettings>(() => ({
    ...DEFAULT_EXPORT_SETTINGS,
    ...(initialPrefs.exportFormat !== undefined
      ? { exportFormat: initialPrefs.exportFormat }
      : {}),
    ...(initialPrefs.exportQuality !== undefined
      ? { exportQuality: initialPrefs.exportQuality }
      : {}),
    ...(initialPrefs.batchExportMode !== undefined
      ? { batchExportMode: initialPrefs.batchExportMode }
      : {}),
  }));
  const [carouselSettings, setCarouselSettings] = useState<CarouselSettings>(() => ({
    ...DEFAULT_CAROUSEL_SETTINGS,
    ...(initialPrefs.carouselSlideRatio !== undefined
      ? { slideRatio: initialPrefs.carouselSlideRatio }
      : {}),
  }));
  const [mattingScope, setMattingScope] = useState<MattingEditScope>('all');
  const [singleImageMeta, setSingleImageMeta] = useState<SingleImageMeta>(INITIAL_SINGLE_META);
  const [hasCustomSingleImage, setHasCustomSingleImage] = useState(false);
  const [batchItems, setBatchItems] = useState<BatchItem[]>([]);
  const [activeBatchIndex, setActiveBatchIndex] = useState(-1);
  const [selectedBatchIds, setSelectedBatchIds] = useState<Set<number>>(() => new Set());
  const [undoBanner, setUndoBanner] = useState<BatchUndoState>(null);
  const [toast, setToast] = useState<AppToast>(null);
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

  const frameSettingsRef = useRef(frameSettings);
  frameSettingsRef.current = frameSettings;

  const carouselSettingsRef = useRef(carouselSettings);
  carouselSettingsRef.current = carouselSettings;

  const mattingScopeRef = useRef(mattingScope);
  mattingScopeRef.current = mattingScope;

  const singleImageMetaRef = useRef(singleImageMeta);
  singleImageMetaRef.current = singleImageMeta;

  const hasCustomSingleImageRef = useRef(hasCustomSingleImage);
  hasCustomSingleImageRef.current = hasCustomSingleImage;

  const batchItemsRef = useRef(batchItems);
  batchItemsRef.current = batchItems;

  const activeBatchIndexRef = useRef(activeBatchIndex);
  activeBatchIndexRef.current = activeBatchIndex;

  const selectedBatchIdsRef = useRef(selectedBatchIds);
  selectedBatchIdsRef.current = selectedBatchIds;

  const selectionAnchorRef = useRef<number | null>(null);

  const loadedImageRef = useRef(loadedImage);
  loadedImageRef.current = loadedImage;

  const pendingUndoRef = useRef<PendingUndoSnapshot | null>(null);
  const pendingResetRef = useRef<PendingResetSnapshot | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const nextToastIdRef = useRef(1);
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

  // Persist non-blob studio preferences
  useEffect(() => {
    try {
      const payload: StoredPrefs = {
        watermarkText: frameSettings.watermarkText,
        watermarkFont: frameSettings.watermarkFont,
        watermarkPosition: frameSettings.watermarkPosition,
        captionLayout: frameSettings.captionLayout,
        exifShowCamera: frameSettings.exifShowCamera,
        exifShowLens: frameSettings.exifShowLens,
        exifShowExposure: frameSettings.exifShowExposure,
        exifShowDate: frameSettings.exifShowDate,
        exportFormat: exportSettings.exportFormat,
        exportQuality: exportSettings.exportQuality,
        batchExportMode: exportSettings.batchExportMode,
        carouselSlideRatio: carouselSettings.slideRatio,
      };
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota/privacy restrictions
    }
  }, [
    frameSettings.watermarkText,
    frameSettings.watermarkFont,
    frameSettings.watermarkPosition,
    frameSettings.captionLayout,
    frameSettings.exifShowCamera,
    frameSettings.exifShowLens,
    frameSettings.exifShowExposure,
    frameSettings.exifShowDate,
    exportSettings.exportFormat,
    exportSettings.exportQuality,
    exportSettings.batchExportMode,
    carouselSettings.slideRatio,
  ]);

  const recommendedCarouselCount = useMemo(
    () =>
      suggestCarouselSlideCount(
        loadedImage.width,
        loadedImage.height,
        carouselSettings.slideRatio,
      ),
    [loadedImage.width, loadedImage.height, carouselSettings.slideRatio],
  );

  // Sync automatic carousel slide count whenever a photo loads or ratio changes while Auto is active
  useEffect(() => {
    if (!carouselSettings.autoCount || loadedImage.width <= 0 || loadedImage.height <= 0) {
      return;
    }
    setCarouselSettings((prev) => {
      if (!prev.autoCount || prev.slideCount === recommendedCarouselCount) {
        return prev;
      }
      return { ...prev, slideCount: recommendedCarouselCount };
    });
  }, [
    carouselSettings.autoCount,
    loadedImage.width,
    loadedImage.height,
    recommendedCarouselCount,
  ]);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    pendingResetRef.current = null;
    setToast(null);
  }, []);

  const showToast = useCallback(
    (
      kind: 'info' | 'success' | 'error',
      message: string,
      options?: { canUndoReset?: boolean; durationMs?: number },
    ) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (!options?.canUndoReset) {
        pendingResetRef.current = null;
      }
      const id = nextToastIdRef.current++;
      setToast({ id, kind, message, canUndoReset: options?.canUndoReset });
      toastTimerRef.current = window.setTimeout(() => {
        toastTimerRef.current = null;
        pendingResetRef.current = null;
        setToast(null);
      }, options?.durationMs ?? TOAST_DURATION_MS);
    },
    [],
  );

  const clearSelection = useCallback(() => {
    setSelectedBatchIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, []);

  const commitPendingUndo = useCallback(() => {
    const pending = pendingUndoRef.current;
    if (!pending) return;
    window.clearTimeout(pending.timerId);
    revokeBatchItemUrls(pending.removedItems);
    pendingUndoRef.current = null;
    setUndoBanner(null);
  }, []);

  const loadImage = useCallback(
    (src: string, name: string) => {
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
          showToast(
            'error',
            `Could not decode "${name}". Please choose a valid JPG, PNG, or WebP photo.`,
          );
        });
    },
    [showToast],
  );

  // Load initial sample image on mount
  useEffect(() => {
    loadImage(SAMPLES[0].src, SAMPLES[0].name);
  }, [loadImage]);

  // Revoke any remaining object URLs & clear timers on unmount
  useEffect(() => {
    return () => {
      thumbnailGeneratorRef.current?.clear();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      const pending = pendingUndoRef.current;
      if (pending) {
        window.clearTimeout(pending.timerId);
        revokeBatchItemUrls(pending.removedItems);
        pendingUndoRef.current = null;
      }
      const single = singleImageMetaRef.current;
      if (single.isObjectUrl) {
        URL.revokeObjectURL(single.src);
      }
      revokeBatchItemUrls(batchItemsRef.current);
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
    (index: number, overrideItems?: BatchItem[], modifiers?: SelectModifiers) => {
      const items = overrideItems ?? batchItemsRef.current;
      if (index < 0 || index >= items.length) return;

      if (modifiers?.shiftKey) {
        const rawAnchor =
          selectionAnchorRef.current ??
          (activeBatchIndexRef.current >= 0 ? activeBatchIndexRef.current : 0);
        const anchor = Math.max(0, Math.min(rawAnchor, items.length - 1));
        const start = Math.min(anchor, index);
        const end = Math.max(anchor, index);
        const range = new Set<number>();
        for (let i = start; i <= end; i++) {
          range.add(items[i].id);
        }
        selectedBatchIdsRef.current = range;
        setSelectedBatchIds(range);
      } else if (modifiers?.metaKey || modifiers?.ctrlKey) {
        const nextSet = new Set(selectedBatchIdsRef.current);
        if (nextSet.size === 0 && activeBatchIndexRef.current >= 0) {
          const activeItem = items[activeBatchIndexRef.current];
          if (activeItem) nextSet.add(activeItem.id);
        }
        const clickedId = items[index].id;
        if (nextSet.has(clickedId)) {
          nextSet.delete(clickedId);
        } else {
          nextSet.add(clickedId);
        }
        selectedBatchIdsRef.current = nextSet;
        setSelectedBatchIds(nextSet);
        selectionAnchorRef.current = index;
      } else {
        if (selectedBatchIdsRef.current.size > 0) {
          const empty = new Set<number>();
          selectedBatchIdsRef.current = empty;
          setSelectedBatchIds(empty);
        }
        selectionAnchorRef.current = index;
      }

      activeBatchIndexRef.current = index;
      setActiveBatchIndex(index);
      const item = items[index];
      loadImage(item.src, item.name);
    },
    [loadImage],
  );

  const resetBatchStatuses = useCallback(() => {
    setBatchItems((prev) => {
      if (!prev.some((item) => item.status !== 'idle' || item.errorMessage)) return prev;
      return prev.map((item) => ({ ...item, status: 'idle', errorMessage: undefined }));
    });
  }, []);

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
            exif: meta.exif,
            captionOverride: meta.captionOverride,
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
        commitPendingUndo();
        clearSelection();
        setMattingScope('all');
        onResetProgress?.();
        const meta = singleImageMetaRef.current;
        if (meta && loadedImageRef.current.src !== meta.src) {
          loadImage(meta.src, meta.name);
        }
      }
    },
    [clearSelection, commitPendingUndo, loadImage, onResetProgress, selectBatchItem],
  );

  const handleFilesImport = useCallback(
    (fileList: FileList | File[]) => {
      if (isExportingRef.current) return;
      const validFiles = Array.from(fileList).filter(
        (file) => file.type && file.type.startsWith('image/'),
      );
      if (validFiles.length === 0) {
        showToast('error', 'No supported images found. Please select JPG, PNG, or WebP photos.');
        return;
      }

      if (
        (modeRef.current === 'single' && validFiles.length === 1) ||
        modeRef.current === 'carousel'
      ) {
        const file = validFiles[0];
        const objectUrl = URL.createObjectURL(file);
        updateSingleMeta(
          {
            file,
            src: objectUrl,
            isObjectUrl: true,
            name: file.name,
            sampleId: null,
            exif: null,
          },
          true,
        );
        loadImage(objectUrl, file.name);
        if (modeRef.current === 'carousel') {
          setCarouselSettings((prev) => (prev.autoCount ? prev : { ...prev, autoCount: true }));
          if (validFiles.length > 1) {
            showToast(
              'info',
              `Carousel splits one photo at a time — loaded "${file.name}". Switch to Batch for multiple photos.`,
            );
          }
        }
        void parseExifFromFile(file).then((exif) => {
          if (!exif) return;
          if (singleImageMetaRef.current.src !== objectUrl) return;
          const updated = { ...singleImageMetaRef.current, exif };
          singleImageMetaRef.current = updated;
          setSingleImageMeta(updated);
        });
        return;
      }

      commitPendingUndo();
      clearSelection();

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
        exif: null,
      }));

      const nextItems = [...batchItemsRef.current, ...newlyAdded];
      batchItemsRef.current = nextItems;
      setBatchItems(nextItems);

      if (activeBatchIndexRef.current === -1 || firstNewIndex === 0) {
        selectBatchItem(firstNewIndex, nextItems);
      }

      thumbnailGeneratorRef.current?.enqueue(newlyAdded);
      for (const added of newlyAdded) {
        if (!added.file) continue;
        void parseExifFromFile(added.file).then((exif) => {
          if (!exif) return;
          setBatchItems((prev) =>
            prev.map((item) => (item.id === added.id ? { ...item, exif } : item)),
          );
        });
      }
      return;
    },
    [clearSelection, commitPendingUndo, loadImage, selectBatchItem, setMode, showToast, updateSingleMeta],
  );

  const selectSample = useCallback(
    (sample: SamplePhoto) => {
      if (isExportingRef.current) return;

      if (modeRef.current === 'batch') {
        commitPendingUndo();
        clearSelection();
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
        if (modeRef.current === 'carousel') {
          setCarouselSettings((prev) => (prev.autoCount ? prev : { ...prev, autoCount: true }));
        }
      }
    },
    [clearSelection, commitPendingUndo, loadImage, selectBatchItem, updateSingleMeta],
  );

  const loadSampleBatch = useCallback(() => {
    if (isExportingRef.current) return;
    commitPendingUndo();
    clearSelection();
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
  }, [clearSelection, commitPendingUndo, selectBatchItem]);

  const scheduleUndo = useCallback(
    (
      previousItems: BatchItem[],
      previousActiveIndex: number,
      removedItems: BatchItem[],
      message: string,
    ) => {
      commitPendingUndo();
      const timerId = window.setTimeout(() => {
        const pending = pendingUndoRef.current;
        if (!pending) return;
        revokeBatchItemUrls(pending.removedItems);
        pendingUndoRef.current = null;
        setUndoBanner(null);
      }, UNDO_WINDOW_MS);

      pendingUndoRef.current = {
        items: previousItems,
        activeIndex: previousActiveIndex,
        removedItems,
        timerId,
      };
      setUndoBanner({ message, count: removedItems.length });
    },
    [commitPendingUndo],
  );

  const removeBatchItem = useCallback(
    (index: number) => {
      if (isExportingRef.current) return;
      const current = batchItemsRef.current;
      const removed = current[index];
      if (!removed) return;

      const prevActiveIndex = activeBatchIndexRef.current;
      const nextItems = current.filter((_, i) => i !== index);
      batchItemsRef.current = nextItems;
      setBatchItems(nextItems);
      clearSelection();

      scheduleUndo(current, prevActiveIndex, [removed], `Removed ${removed.name}`);

      if (nextItems.length === 0) {
        activeBatchIndexRef.current = -1;
        setActiveBatchIndex(-1);
        selectionAnchorRef.current = null;
        const fallback = singleImageMetaRef.current;
        loadImage(fallback.src, fallback.name);
        return;
      }

      const nextActive =
        index <= prevActiveIndex ? Math.max(0, prevActiveIndex - 1) : prevActiveIndex;
      selectBatchItem(nextActive, nextItems);
    },
    [clearSelection, loadImage, scheduleUndo, selectBatchItem],
  );

  const removeSelectedBatchItems = useCallback(() => {
    if (isExportingRef.current || selectedBatchIdsRef.current.size === 0) return;
    const current = batchItemsRef.current;
    const selectedSet = selectedBatchIdsRef.current;
    const removedItems = current.filter((item) => selectedSet.has(item.id));
    if (removedItems.length === 0) return;

    const prevActiveIndex = activeBatchIndexRef.current;
    const prevActiveItem = current[prevActiveIndex];
    const nextItems = current.filter((item) => !selectedSet.has(item.id));

    batchItemsRef.current = nextItems;
    setBatchItems(nextItems);
    clearSelection();
    selectionAnchorRef.current = null;

    scheduleUndo(
      current,
      prevActiveIndex,
      removedItems,
      `Removed ${removedItems.length} ${removedItems.length === 1 ? 'photo' : 'photos'}`,
    );

    if (nextItems.length === 0) {
      activeBatchIndexRef.current = -1;
      setActiveBatchIndex(-1);
      const fallback = singleImageMetaRef.current;
      loadImage(fallback.src, fallback.name);
      return;
    }

    const survivingActiveIdx = prevActiveItem
      ? nextItems.findIndex((item) => item.id === prevActiveItem.id)
      : -1;
    const nextActive =
      survivingActiveIdx >= 0
        ? survivingActiveIdx
        : Math.min(Math.max(0, prevActiveIndex), nextItems.length - 1);
    selectBatchItem(nextActive, nextItems);
  }, [clearSelection, loadImage, scheduleUndo, selectBatchItem]);

  const reorderBatchItems = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (isExportingRef.current || fromIndex === toIndex) return;
      const current = batchItemsRef.current;
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= current.length ||
        toIndex >= current.length
      ) {
        return;
      }

      const activeId = current[activeBatchIndexRef.current]?.id;
      const nextItems = reorderArray(current, fromIndex, toIndex);
      batchItemsRef.current = nextItems;
      setBatchItems(nextItems);
      clearSelection();

      const nextActive =
        activeId !== undefined
          ? nextItems.findIndex((item) => item.id === activeId)
          : activeBatchIndexRef.current;
      if (nextActive >= 0) {
        activeBatchIndexRef.current = nextActive;
        setActiveBatchIndex(nextActive);
        selectionAnchorRef.current = nextActive;
      }
    },
    [clearSelection],
  );

  const clearBatch = useCallback(() => {
    if (isExportingRef.current || batchItemsRef.current.length === 0) return;
    const current = batchItemsRef.current;
    const prevActiveIndex = activeBatchIndexRef.current;

    thumbnailGeneratorRef.current?.clear();
    batchItemsRef.current = [];
    activeBatchIndexRef.current = -1;
    setBatchItems([]);
    setActiveBatchIndex(-1);
    clearSelection();
    selectionAnchorRef.current = null;
    onResetProgress?.();

    scheduleUndo(
      current,
      prevActiveIndex,
      current,
      `Cleared ${current.length} ${current.length === 1 ? 'photo' : 'photos'}`,
    );

    const fallback = singleImageMetaRef.current;
    loadImage(fallback.src, fallback.name);
  }, [clearSelection, loadImage, onResetProgress, scheduleUndo]);

  const undoLastRemoval = useCallback(() => {
    if (isExportingRef.current) return;
    const pending = pendingUndoRef.current;
    if (!pending) return;

    window.clearTimeout(pending.timerId);
    pendingUndoRef.current = null;
    setUndoBanner(null);
    clearSelection();

    batchItemsRef.current = pending.items;
    setBatchItems(pending.items);

    const targetIdx =
      pending.activeIndex >= 0 && pending.activeIndex < pending.items.length
        ? pending.activeIndex
        : 0;
    if (pending.items.length > 0) {
      selectBatchItem(targetIdx, pending.items);
      const missingThumbs = pending.items.filter((item) => item.file && !item.thumbUrl);
      if (missingThumbs.length > 0) {
        thumbnailGeneratorRef.current?.enqueue(missingThumbs);
      }
    }
  }, [clearSelection, selectBatchItem]);

  const dismissUndo = useCallback(() => {
    commitPendingUndo();
  }, [commitPendingUndo]);

  const updateBatchItemStatus = useCallback(
    (id: number, status: BatchItemStatus, errorMessage?: string) => {
      setBatchItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status, errorMessage } : item)),
      );
    },
    [],
  );

  const updateActiveItemOverride = useCallback((patch: Partial<BatchItemOverrides>) => {
    const idx = activeBatchIndexRef.current;
    const target = batchItemsRef.current[idx];
    if (!target) return;

    setBatchItems((prev) =>
      prev.map((item) => {
        if (item.id !== target.id) return item;
        return {
          ...item,
          status: 'idle',
          errorMessage: undefined,
          overrides: {
            ...item.overrides,
            ...patch,
          },
        };
      }),
    );
  }, []);

  const resetActiveItemOverrides = useCallback(() => {
    const idx = activeBatchIndexRef.current;
    const target = batchItemsRef.current[idx];
    if (!target?.overrides) return;

    setBatchItems((prev) =>
      prev.map((item) => {
        if (item.id !== target.id) return item;
        return {
          ...item,
          status: 'idle',
          errorMessage: undefined,
          overrides: undefined,
        };
      }),
    );
  }, []);

  const updateActiveCaptionOverride = useCallback((patch: Partial<CaptionManualOverride>) => {
    if (modeRef.current === 'single') {
      const nextOverride = { ...singleImageMetaRef.current.captionOverride, ...patch };
      const updated = { ...singleImageMetaRef.current, captionOverride: nextOverride };
      singleImageMetaRef.current = updated;
      setSingleImageMeta(updated);
      return;
    }

    const idx = activeBatchIndexRef.current;
    const target = batchItemsRef.current[idx];
    if (!target) return;

    setBatchItems((prev) =>
      prev.map((item) => {
        if (item.id !== target.id) return item;
        return {
          ...item,
          status: 'idle',
          errorMessage: undefined,
          captionOverride: {
            ...item.captionOverride,
            ...patch,
          },
        };
      }),
    );
  }, []);

  const resetActiveCaptionOverride = useCallback(() => {
    if (modeRef.current === 'single') {
      if (!singleImageMetaRef.current.captionOverride) return;
      const updated = { ...singleImageMetaRef.current, captionOverride: undefined };
      singleImageMetaRef.current = updated;
      setSingleImageMeta(updated);
      return;
    }

    const idx = activeBatchIndexRef.current;
    const target = batchItemsRef.current[idx];
    if (!target?.captionOverride) return;

    setBatchItems((prev) =>
      prev.map((item) =>
        item.id === target.id
          ? { ...item, status: 'idle', errorMessage: undefined, captionOverride: undefined }
          : item,
      ),
    );
  }, []);

  const updateFrameSetting = useCallback(
    (patch: Partial<FrameSettings>) => {
      setFrameSettings((prev) => ({ ...prev, ...patch }));
      resetBatchStatuses();
    },
    [resetBatchStatuses],
  );

  const updateCarouselSetting = useCallback((patch: Partial<CarouselSettings>) => {
    setCarouselSettings((prev) => {
      const nextRatio = patch.slideRatio ?? prev.slideRatio;
      const nextAutoCount =
        patch.autoCount !== undefined
          ? patch.autoCount
          : patch.slideCount !== undefined
            ? false
            : prev.autoCount;
      const nextSlideCount = nextAutoCount
        ? suggestCarouselSlideCount(
            loadedImageRef.current.width,
            loadedImageRef.current.height,
            nextRatio,
          )
        : (patch.slideCount ?? prev.slideCount);

      return {
        ...prev,
        ...patch,
        slideRatio: nextRatio,
        autoCount: nextAutoCount,
        slideCount: nextSlideCount,
      };
    });
  }, []);

  const updateExportSetting = useCallback(
    (patch: Partial<ExportSettings>) => {
      setExportSettings((prev) => ({ ...prev, ...patch }));
      resetBatchStatuses();
    },
    [resetBatchStatuses],
  );

  const applyPreset = useCallback(
    (presetId: PresetId) => {
      const preset = PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setFrameSettings((prev) => ({
        ...prev,
        ...PRESET_BASE_RESET,
        ...preset.overrides,
      }));
      resetBatchStatuses();
    },
    [resetBatchStatuses],
  );

  const resetToDefaults = useCallback(() => {
    const overridesById = new Map<number, BatchItemOverrides>();
    const captionsById = new Map<number, CaptionManualOverride>();
    for (const item of batchItemsRef.current) {
      if (item.overrides) {
        overridesById.set(item.id, { ...item.overrides });
      }
      if (item.captionOverride) {
        captionsById.set(item.id, { ...item.captionOverride });
      }
    }
    pendingResetRef.current = {
      frameSettings: frameSettingsRef.current,
      carouselSettings: carouselSettingsRef.current,
      mattingScope: mattingScopeRef.current,
      overridesById,
      captionsById,
      singleCaptionOverride: singleImageMetaRef.current.captionOverride
        ? { ...singleImageMetaRef.current.captionOverride }
        : undefined,
    };

    setFrameSettings(DEFAULT_FRAME_SETTINGS);
    setCarouselSettings({
      ...DEFAULT_CAROUSEL_SETTINGS,
      slideCount: suggestCarouselSlideCount(
        loadedImageRef.current.width,
        loadedImageRef.current.height,
        DEFAULT_CAROUSEL_SETTINGS.slideRatio,
      ),
    });
    setMattingScope('all');
    if (singleImageMetaRef.current.captionOverride) {
      const clearedSingle = { ...singleImageMetaRef.current, captionOverride: undefined };
      singleImageMetaRef.current = clearedSingle;
      setSingleImageMeta(clearedSingle);
    }
    setBatchItems((prev) => {
      if (
        !prev.some(
          (item) =>
            item.overrides || item.captionOverride || item.status !== 'idle' || item.errorMessage,
        )
      ) {
        return prev;
      }
      return prev.map((item) => ({
        ...item,
        overrides: undefined,
        captionOverride: undefined,
        status: 'idle',
        errorMessage: undefined,
      }));
    });
    showToast('info', 'Reset framing settings to defaults', {
      canUndoReset: true,
      durationMs: UNDO_WINDOW_MS,
    });
  }, [showToast]);

  const undoResetSettings = useCallback(() => {
    const snapshot = pendingResetRef.current;
    if (!snapshot) return;
    pendingResetRef.current = null;
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
    setFrameSettings(snapshot.frameSettings);
    setCarouselSettings(snapshot.carouselSettings);
    setMattingScope(snapshot.mattingScope);
    if (snapshot.singleCaptionOverride) {
      const restoredSingle = {
        ...singleImageMetaRef.current,
        captionOverride: snapshot.singleCaptionOverride,
      };
      singleImageMetaRef.current = restoredSingle;
      setSingleImageMeta(restoredSingle);
    }
    if (snapshot.overridesById.size > 0 || snapshot.captionsById.size > 0) {
      setBatchItems((prev) =>
        prev.map((item) => {
          const savedOverride = snapshot.overridesById.get(item.id);
          const savedCaption = snapshot.captionsById.get(item.id);
          return savedOverride || savedCaption
            ? {
                ...item,
                ...(savedOverride ? { overrides: savedOverride } : {}),
                ...(savedCaption ? { captionOverride: savedCaption } : {}),
                status: 'idle',
                errorMessage: undefined,
              }
            : item;
        }),
      );
    }
  }, []);

  const activeBatchItem = useMemo(
    () =>
      mode === 'batch' && activeBatchIndex >= 0 && activeBatchIndex < batchItems.length
        ? batchItems[activeBatchIndex]
        : null,
    [activeBatchIndex, batchItems, mode],
  );

  const effectiveFrameSettings = useMemo(
    () => (mode === 'batch' ? resolveItemFrameSettings(frameSettings, activeBatchItem) : frameSettings),
    [activeBatchItem, frameSettings, mode],
  );

  const activeCaptionSource = useMemo<PhotoCaptionSource>(() => {
    if (mode === 'batch') {
      return activeBatchItem
        ? { exif: activeBatchItem.exif, captionOverride: activeBatchItem.captionOverride }
        : { exif: singleImageMeta.exif, captionOverride: singleImageMeta.captionOverride };
    }
    return { exif: singleImageMeta.exif, captionOverride: singleImageMeta.captionOverride };
  }, [activeBatchItem, mode, singleImageMeta]);

  // Keyboard navigation & Alt+Arrow reordering in batch mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modeRef.current !== 'batch' || isExportingRef.current) return;
      const tag = document.activeElement?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape' && selectedBatchIdsRef.current.size > 0) {
        e.preventDefault();
        clearSelection();
        return;
      }

      if (batchItemsRef.current.length <= 1) return;

      if (e.altKey && e.key === 'ArrowLeft' && activeBatchIndexRef.current > 0) {
        e.preventDefault();
        reorderBatchItems(activeBatchIndexRef.current, activeBatchIndexRef.current - 1);
      } else if (
        e.altKey &&
        e.key === 'ArrowRight' &&
        activeBatchIndexRef.current < batchItemsRef.current.length - 1
      ) {
        e.preventDefault();
        reorderBatchItems(activeBatchIndexRef.current, activeBatchIndexRef.current + 1);
      } else if (!e.altKey && e.key === 'ArrowLeft' && activeBatchIndexRef.current > 0) {
        e.preventDefault();
        selectBatchItem(activeBatchIndexRef.current - 1);
      } else if (
        !e.altKey &&
        e.key === 'ArrowRight' &&
        activeBatchIndexRef.current < batchItemsRef.current.length - 1
      ) {
        e.preventDefault();
        selectBatchItem(activeBatchIndexRef.current + 1);
      } else if (e.key === 'Home' && activeBatchIndexRef.current !== 0) {
        e.preventDefault();
        selectBatchItem(0);
      } else if (
        e.key === 'End' &&
        activeBatchIndexRef.current !== batchItemsRef.current.length - 1
      ) {
        e.preventDefault();
        selectBatchItem(batchItemsRef.current.length - 1);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [clearSelection, reorderBatchItems, selectBatchItem]);

  return {
    mode,
    frameSettings,
    effectiveFrameSettings,
    carouselSettings,
    recommendedCarouselCount,
    exportSettings,
    mattingScope,
    setMattingScope,
    singleImageMeta,
    hasCustomSingleImage,
    batchItems,
    activeBatchIndex,
    activeBatchItem,
    activeCaptionSource,
    selectedBatchIds,
    undoBanner,
    toast,
    loadedImage,
    setMode,
    handleFilesImport,
    selectSample,
    loadSampleBatch,
    selectBatchItem,
    removeBatchItem,
    removeSelectedBatchItems,
    clearSelection,
    reorderBatchItems,
    clearBatch,
    undoLastRemoval,
    dismissUndo,
    showToast,
    dismissToast,
    undoResetSettings,
    updateBatchItemStatus,
    resetBatchStatuses,
    updateActiveItemOverride,
    resetActiveItemOverrides,
    updateActiveCaptionOverride,
    resetActiveCaptionOverride,
    updateFrameSetting,
    updateCarouselSetting,
    updateExportSetting,
    applyPreset,
    resetToDefaults,
  };
}
