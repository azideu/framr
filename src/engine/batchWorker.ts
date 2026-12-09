import type { WorkerRequest, WorkerResponse } from '../types/framr';
import { drawFramedImage } from './canvasRenderer';
import { calculateExportDimensions } from './layout';
import { crc32 } from './zip';

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const { id, blob, settings } = e.data;
  let bitmap: ImageBitmap | null = null;

  try {
    bitmap = await createImageBitmap(blob);
    const { w: canvasW, h: canvasH } = calculateExportDimensions(
      bitmap.width,
      bitmap.height,
      settings.canvasRatio,
      settings.borderSize,
    );

    const canvas = new OffscreenCanvas(canvasW, canvasH);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to acquire OffscreenCanvas 2D context.');
    }

    drawFramedImage(
      ctx,
      bitmap,
      bitmap.width,
      bitmap.height,
      canvasW,
      canvasH,
      settings,
      settings.previewRef,
      { renderWatermark: false },
    );

    bitmap.close();
    bitmap = null;

    const outBlob = await canvas.convertToBlob({
      type: settings.exportFormat,
      quality: settings.exportFormat === 'image/jpeg' ? settings.exportQuality / 100 : undefined,
    });
    canvas.width = 1;
    canvas.height = 1;

    const buffer = await outBlob.arrayBuffer();
    const crc = crc32(new Uint8Array(buffer));
    const response: WorkerResponse = { id, ok: true, buffer, crc };
    self.postMessage(response, { transfer: [buffer] });
  } catch (err) {
    if (bitmap) {
      try {
        bitmap.close();
      } catch {
        // ignore close failure
      }
    }
    const response: WorkerResponse = {
      id,
      ok: false,
      error: err instanceof Error && err.message ? err.message : 'Worker render failed',
    };
    self.postMessage(response);
  }
};
