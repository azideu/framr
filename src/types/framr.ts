export type AppMode = 'single' | 'batch' | 'carousel';

export type CarouselSlideRatio = '4:5' | '1:1';

export type CarouselSlideCount = 2 | 3 | 4 | 5;

export interface CarouselSettings {
  slideRatio: CarouselSlideRatio;
  slideCount: CarouselSlideCount;
  autoCount: boolean;
  showGuides: boolean;
}

export interface CarouselExportDimensions {
  slideW: number;
  slideH: number;
  totalW: number;
  totalH: number;
  slideCount: CarouselSlideCount;
}

export type CanvasRatio = '1:1' | '4:5' | '9:16' | 'original';

export type WatermarkFont = 'EB Garamond' | 'Inter' | 'Alex Brush';

export type WatermarkPosition = 'bottom-center' | 'bottom-right' | 'bottom-left';

export type CaptionLayout = 'signature-only' | 'exif-centered' | 'split-gallery' | 'exif-only';

export interface ExifMetadata {
  make?: string;
  model?: string;
  lensModel?: string;
  focalLengthMm?: number;
  fNumber?: number;
  exposureTimeSec?: number;
  iso?: number;
  dateTaken?: string;
}

export interface CaptionManualOverride {
  camera?: string;
  lens?: string;
  exposure?: string;
  date?: string;
}

export interface PhotoCaptionSource {
  exif?: ExifMetadata | null;
  captionOverride?: CaptionManualOverride;
}

export type ExportFormat = 'image/jpeg' | 'image/png';

export type BatchExportMode = 'zip' | 'individual';

export type PresetId = 'gallery-white' | 'obsidian-dark' | 'polaroid' | 'museum-cream';

export type BatchItemStatus = 'idle' | 'processing' | 'done' | 'error';

export interface FrameSettings {
  canvasRatio: CanvasRatio;
  borderColor: string;
  borderSize: number;
  imageScale: number;
  verticalOffset: number;
  frameRounding: number;
  imageRounding: number;
  shadowBlur: number;
  shadowOpacity: number;
  watermarkActive: boolean;
  watermarkText: string;
  watermarkFont: WatermarkFont;
  watermarkPosition: WatermarkPosition;
  watermarkSize: number;
  watermarkOpacity: number;
  captionLayout: CaptionLayout;
  exifShowCamera: boolean;
  exifShowLens: boolean;
  exifShowExposure: boolean;
  exifShowDate: boolean;
}

export interface ExportSettings {
  exportFormat: ExportFormat;
  exportQuality: number;
  batchExportMode: BatchExportMode;
}

export interface SingleImageMeta {
  file: File | null;
  src: string;
  isObjectUrl: boolean;
  name: string;
  sampleId: string | null;
  exif?: ExifMetadata | null;
  captionOverride?: CaptionManualOverride;
}

export interface BatchItemOverrides {
  imageScale?: number;
  verticalOffset?: number;
}

export type MattingEditScope = 'all' | 'photo';

export interface BatchItem {
  id: number;
  file: File | null;
  src: string;
  thumbUrl: string | null;
  isObjectUrl: boolean;
  name: string;
  status: BatchItemStatus;
  errorMessage?: string;
  overrides?: BatchItemOverrides;
  exif?: ExifMetadata | null;
  captionOverride?: CaptionManualOverride;
}

export type BatchUndoState = {
  message: string;
  count: number;
} | null;

export type AppToast = {
  id: number;
  kind: 'info' | 'success' | 'error';
  message: string;
  canUndoReset?: boolean;
} | null;

export interface LoadedImageState {
  element: HTMLImageElement | null;
  src: string;
  name: string;
  width: number;
  height: number;
}

export interface BatchProgressState {
  visible: boolean;
  label: string;
  completed: number;
  total: number;
  liveStatus: string;
  canCancel: boolean;
  cancelling: boolean;
}

export interface WorkerRenderSettings {
  canvasRatio: CanvasRatio;
  borderColor: string;
  borderSize: number;
  imageScale: number;
  verticalOffset: number;
  frameRounding: number;
  imageRounding: number;
  shadowBlur: number;
  shadowOpacity: number;
  exportFormat: ExportFormat;
  exportQuality: number;
  previewRef: number;
}

export interface WorkerRequest {
  id: number;
  blob: Blob;
  settings: WorkerRenderSettings;
}

export type WorkerResponse =
  | {
      id: number;
      ok: true;
      buffer: ArrayBuffer;
      crc: number;
    }
  | {
      id: number;
      ok: false;
      error: string;
    };
