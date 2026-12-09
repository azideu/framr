import type { ExportFormat, FrameSettings } from '../types/framr';
import { hexToRgb, isColorDark } from './color';
import { calculateExportDimensions, getBorderRatio, type Dimensions } from './layout';

export type RenderContext2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export type DrawFrameSettings = Pick<
  FrameSettings,
  | 'canvasRatio'
  | 'borderColor'
  | 'borderSize'
  | 'imageScale'
  | 'verticalOffset'
  | 'frameRounding'
  | 'imageRounding'
  | 'shadowBlur'
  | 'shadowOpacity'
> &
  Partial<
    Pick<
      FrameSettings,
      | 'watermarkActive'
      | 'watermarkText'
      | 'watermarkFont'
      | 'watermarkPosition'
      | 'watermarkSize'
      | 'watermarkOpacity'
    >
  >;

/** Draw a rounded rectangle path with arcTo fallback for older contexts. */
export function drawRoundedRectPath(
  ctx: RenderContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const radius = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draw a framed, matted, shadowed, and optionally watermarked image onto any 2D canvas context.
 * Shared identically by main-thread exports and the OffscreenCanvas Web Worker.
 */
export function drawFramedImage(
  ctx: RenderContext2D,
  source: HTMLImageElement | ImageBitmap,
  imgWidth: number,
  imgHeight: number,
  canvasW: number,
  canvasH: number,
  settings: DrawFrameSettings,
  previewRef: number,
  options?: { renderWatermark?: boolean },
): Dimensions {
  const longestSide = Math.max(canvasW, canvasH);
  const scaleFactor = longestSide / previewRef;

  // 1. Draw Background Frame
  ctx.fillStyle = settings.borderColor;

  if (settings.frameRounding > 0) {
    const highResFrameRadius = settings.frameRounding * scaleFactor;
    ctx.beginPath();
    drawRoundedRectPath(ctx, 0, 0, canvasW, canvasH, highResFrameRadius);
    ctx.fill();
    ctx.clip();
  } else {
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  // Border thickness in high-res pixels
  const B = longestSide * getBorderRatio(settings.borderSize);

  // Inner Bounding Box
  const boxX = B;
  const boxY = B;
  const boxW = Math.max(canvasW - 2 * B, 1);
  const boxH = Math.max(canvasH - 2 * B, 1);

  // 2. Compute drawing position for the image (contain fit)
  const imageRatio = imgWidth / imgHeight;
  const boxRatio = boxW / boxH;

  let drawW: number;
  let drawH: number;
  if (imageRatio >= boxRatio) {
    drawW = boxW;
    drawH = boxW / imageRatio;
  } else {
    drawH = boxH;
    drawW = boxH * imageRatio;
  }

  const scaleMultiplier = settings.imageScale / 100;
  drawW *= scaleMultiplier;
  drawH *= scaleMultiplier;

  const drawX = boxX + (boxW - drawW) / 2;
  const drawY = boxY + (boxH - drawH) / 2 + (settings.verticalOffset / 100) * boxH;

  // 3. Draw Matte Shadow (if active)
  if (settings.shadowBlur > 0) {
    ctx.save();
    const rgb = hexToRgb(settings.borderColor);
    const shadowColorStr = isColorDark(rgb)
      ? `rgba(255, 255, 255, ${settings.shadowOpacity / 200})`
      : `rgba(0, 0, 0, ${settings.shadowOpacity / 100})`;
    const highResShadowBlur = settings.shadowBlur * scaleFactor;

    ctx.shadowColor = shadowColorStr;
    ctx.shadowBlur = highResShadowBlur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = highResShadowBlur * 0.3;
    ctx.fillStyle = settings.borderColor;

    if (settings.imageRounding > 0) {
      const highResImageRadius = settings.imageRounding * scaleFactor;
      ctx.beginPath();
      drawRoundedRectPath(ctx, drawX, drawY, drawW, drawH, highResImageRadius);
      ctx.fill();
    } else {
      ctx.fillRect(drawX, drawY, drawW, drawH);
    }
    ctx.restore();
  }

  // 4. Draw Clipped Image
  ctx.save();
  if (settings.imageRounding > 0) {
    const highResImageRadius = settings.imageRounding * scaleFactor;
    ctx.beginPath();
    drawRoundedRectPath(ctx, drawX, drawY, drawW, drawH, highResImageRadius);
    ctx.clip();
  }
  ctx.drawImage(source, drawX, drawY, drawW, drawH);
  ctx.restore();

  // 5. Render Watermark / Signature text (main-thread canvas only)
  if (options?.renderWatermark && settings.watermarkActive) {
    ctx.save();
    const watermarkSize = settings.watermarkSize ?? 2.0;
    const watermarkOpacity = settings.watermarkOpacity ?? 60;
    const watermarkFont = settings.watermarkFont ?? 'EB Garamond';
    const watermarkPosition = settings.watermarkPosition ?? 'bottom-center';
    const watermarkText = settings.watermarkText ?? '';

    const fontSizePx = longestSide * (watermarkSize / 100);
    if (watermarkFont === 'EB Garamond') {
      ctx.font = `italic ${fontSizePx}px 'EB Garamond', serif`;
    } else if (watermarkFont === 'Alex Brush') {
      ctx.font = `${fontSizePx * 1.2}px 'Alex Brush', cursive`;
    } else {
      ctx.font = `500 ${fontSizePx}px 'Inter', sans-serif`;
    }

    const borderRgb = hexToRgb(settings.borderColor);
    ctx.fillStyle = isColorDark(borderRgb) ? '#FFFFFF' : '#000000';
    ctx.globalAlpha = watermarkOpacity / 100;
    ctx.textBaseline = 'middle';

    const marginX = canvasW * 0.04;
    const marginY = canvasH - longestSide * 0.025;
    let targetX = canvasW / 2;

    if (watermarkPosition === 'bottom-center') {
      ctx.textAlign = 'center';
      targetX = canvasW / 2;
    } else if (watermarkPosition === 'bottom-left') {
      ctx.textAlign = 'left';
      targetX = marginX;
    } else {
      ctx.textAlign = 'right';
      targetX = canvasW - marginX;
    }

    ctx.fillText(watermarkText, targetX, marginY);
    ctx.restore();
  }

  return { w: canvasW, h: canvasH };
}

/** Render a full-resolution HTMLCanvasElement on the main thread. */
export function renderHighResCanvas(
  source: HTMLImageElement | ImageBitmap,
  settings: FrameSettings,
  previewRef: number,
  reusableCanvas: HTMLCanvasElement | null = null,
): HTMLCanvasElement {
  const { w: canvasW, h: canvasH } = calculateExportDimensions(
    source.width,
    source.height,
    settings.canvasRatio,
    settings.borderSize,
  );

  const canvas = reusableCanvas || document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to acquire 2D canvas context.');
  }

  drawFramedImage(ctx, source, source.width, source.height, canvasW, canvasH, settings, previewRef, {
    renderWatermark: true,
  });

  return canvas;
}

/** Serialize an HTMLCanvasElement into a compressed JPEG or lossless PNG Blob. */
export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: ExportFormat,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas serialization returned empty blob.'));
      },
      mimeType,
      mimeType === 'image/jpeg' ? quality : undefined,
    );
  });
}

/** Load an image URL into an HTMLImageElement, enabling CORS when loading cross-origin HTTP(S) URLs. */
export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (src.startsWith('http') && !src.includes(window.location.host)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}
