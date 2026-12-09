import type { BatchItem } from '../types/framr';
import { canvasToBlob } from './canvasRenderer';

const THUMB_MAX_DIM = 160;
const MAX_THUMB_WORKERS = 4;

export interface ThumbnailGeneratorCallbacks {
  isItemStillPresent: (id: number) => boolean;
  onThumbnailReady: (id: number, thumbUrl: string) => void;
}

/** Concurrent thumbnail generator queue using createImageBitmap + shared scratch canvas. */
export class ThumbnailGenerator {
  private readonly queue: BatchItem[] = [];
  private activeWorkers = 0;
  private sharedCanvas: HTMLCanvasElement | null = null;
  private readonly callbacks: ThumbnailGeneratorCallbacks;

  constructor(callbacks: ThumbnailGeneratorCallbacks) {
    this.callbacks = callbacks;
  }

  enqueue(items: BatchItem[]): void {
    for (const item of items) {
      if (item.file && !item.thumbUrl) {
        this.queue.push(item);
      }
    }
    this.pump();
  }

  clear(): void {
    this.queue.length = 0;
  }

  private pump(): void {
    while (this.activeWorkers < MAX_THUMB_WORKERS && this.queue.length > 0) {
      const item = this.queue.shift();
      if (!item || !this.callbacks.isItemStillPresent(item.id) || item.thumbUrl) {
        continue;
      }
      this.activeWorkers++;
      this.generateThumbnail(item)
        .catch(() => {})
        .finally(() => {
          this.activeWorkers--;
          this.pump();
        });
    }
  }

  private async generateThumbnail(item: BatchItem): Promise<void> {
    if (!item.file || typeof createImageBitmap !== 'function') return;

    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(item.file, {
        resizeWidth: THUMB_MAX_DIM,
        resizeQuality: 'low',
      });
    } catch {
      bitmap = await createImageBitmap(item.file);
    }

    try {
      const scale = Math.min(1, THUMB_MAX_DIM / Math.max(bitmap.width, bitmap.height));
      const tw = Math.max(1, Math.round(bitmap.width * scale));
      const th = Math.max(1, Math.round(bitmap.height * scale));

      if (!this.sharedCanvas) {
        this.sharedCanvas = document.createElement('canvas');
      }
      this.sharedCanvas.width = tw;
      this.sharedCanvas.height = th;
      const tctx = this.sharedCanvas.getContext('2d');
      if (!tctx) return;

      tctx.drawImage(bitmap, 0, 0, tw, th);

      const thumbBlob = await canvasToBlob(this.sharedCanvas, 'image/jpeg', 0.7);
      const thumbUrl = URL.createObjectURL(thumbBlob);

      if (!this.callbacks.isItemStillPresent(item.id)) {
        URL.revokeObjectURL(thumbUrl);
        return;
      }

      this.callbacks.onThumbnailReady(item.id, thumbUrl);
    } finally {
      bitmap.close();
    }
  }
}
