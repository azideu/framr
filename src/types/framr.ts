export type AppMode = 'single' | 'batch';

export type CanvasRatio = '1:1' | '4:5' | '9:16' | 'original';

export type WatermarkFont = 'EB Garamond' | 'Inter' | 'Alex Brush';

export type WatermarkPosition = 'bottom-center' | 'bottom-right' | 'bottom-left';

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
