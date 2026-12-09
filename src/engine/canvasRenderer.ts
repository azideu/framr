import type {
  CarouselExportDimensions,
  ExportFormat,
  FrameSettings,
  PhotoCaptionSource,
} from '../types/framr';
import { hexToRgb, isColorDark } from './color';
import { resolveCaptionContent } from './exif';
import {
  CANONICAL_PREVIEW_REF,
  calculateExportDimensions,
  computeCaptionLayout,
  computeCarouselGeometry,
  computeFrameGeometry,
  type Dimensions,
} from './layout';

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
      | 'captionLayout'
      | 'exifShowCamera'
      | 'exifShowLens'
      | 'exifShowExposure'
      | 'exifShowDate'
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
 * Draw a framed, matted, shadowed, and optionally captioned image onto any 2D canvas context.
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
  previewRef = CANONICAL_PREVIEW_REF,
  options?: { renderWatermark?: boolean; captionSource?: PhotoCaptionSource },
): Dimensions {
  const g = computeFrameGeometry(imgWidth, imgHeight, canvasW, canvasH, settings, previewRef);

  // 1. Draw Background Frame
  ctx.fillStyle = settings.borderColor;

  if (settings.frameRounding > 0) {
    ctx.beginPath();
    drawRoundedRectPath(ctx, 0, 0, canvasW, canvasH, g.frameRadiusPx);
    ctx.fill();
    ctx.clip();
  } else {
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  // 2. Draw Matte Shadow (if active)
  if (settings.shadowBlur > 0) {
    ctx.save();
    const rgb = hexToRgb(settings.borderColor);
    const shadowColorStr = isColorDark(rgb)
      ? `rgba(255, 255, 255, ${settings.shadowOpacity / 200})`
      : `rgba(0, 0, 0, ${settings.shadowOpacity / 100})`;

    ctx.shadowColor = shadowColorStr;
    ctx.shadowBlur = g.shadowBlurPx;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = g.shadowOffsetYPx;
    ctx.fillStyle = settings.borderColor;

    if (settings.imageRounding > 0) {
      ctx.beginPath();
      drawRoundedRectPath(ctx, g.drawX, g.drawY, g.drawW, g.drawH, g.imageRadiusPx);
      ctx.fill();
    } else {
      ctx.fillRect(g.drawX, g.drawY, g.drawW, g.drawH);
    }
    ctx.restore();
  }

  // 3. Draw Clipped Image
  ctx.save();
  if (settings.imageRounding > 0) {
    ctx.beginPath();
    drawRoundedRectPath(ctx, g.drawX, g.drawY, g.drawW, g.drawH, g.imageRadiusPx);
    ctx.clip();
  }
  ctx.drawImage(source, g.drawX, g.drawY, g.drawW, g.drawH);
  ctx.restore();

  // 4. Render Caption & Signature runs (main-thread canvas only)
  if (options?.renderWatermark && settings.watermarkActive) {
    const resolved = resolveCaptionContent(
      {
        watermarkActive: settings.watermarkActive,
        watermarkText: settings.watermarkText ?? '',
        captionLayout: settings.captionLayout ?? 'split-gallery',
        exifShowCamera: settings.exifShowCamera ?? true,
        exifShowLens: settings.exifShowLens ?? false,
        exifShowExposure: settings.exifShowExposure ?? true,
        exifShowDate: settings.exifShowDate ?? false,
      },
      options.captionSource?.exif,
      options.captionSource?.captionOverride,
    );

    const plan = computeCaptionLayout(
      g,
      canvasW,
      canvasH,
      {
        watermarkActive: settings.watermarkActive,
        watermarkFont: settings.watermarkFont ?? 'EB Garamond',
        watermarkPosition: settings.watermarkPosition ?? 'bottom-center',
        watermarkSize: settings.watermarkSize ?? 2.0,
      },
      resolved,
    );

    if (plan.runs.length > 0) {
      const borderRgb = hexToRgb(settings.borderColor);
      const fillColor = isColorDark(borderRgb) ? '#FFFFFF' : '#000000';
      const baseAlpha = (settings.watermarkOpacity ?? 60) / 100;
      const watermarkFont = settings.watermarkFont ?? 'EB Garamond';

      for (const run of plan.runs) {
        ctx.save();
        if (run.fontKind === 'signature') {
          if (watermarkFont === 'EB Garamond') {
            ctx.font = `italic 400 ${run.fontSizePx}px 'EB Garamond', serif`;
          } else if (watermarkFont === 'Alex Brush') {
            ctx.font = `400 ${run.fontSizePx}px 'Alex Brush', cursive`;
          } else {
            ctx.font = `500 ${run.fontSizePx}px 'Inter', sans-serif`;
          }
        } else if (run.fontKind === 'exif-primary') {
          ctx.font = `600 ${run.fontSizePx}px 'Inter', sans-serif`;
        } else {
          ctx.font = `400 ${run.fontSizePx}px 'Inter', sans-serif`;
        }

        ctx.fillStyle = fillColor;
        ctx.globalAlpha = baseAlpha * run.opacityMultiplier;
        ctx.textBaseline = 'middle';
        ctx.textAlign = run.align;
        ctx.fillText(run.text, run.x, run.y, run.maxWidthPx);
        ctx.restore();
      }
    }
  }

  return { w: canvasW, h: canvasH };
}

/**
 * Draw a single sequential slice (`slideIndex`) of a continuous gallery carousel
 * onto a `slideW x slideH` canvas so large panoramas never exceed browser canvas limits.
 */
export function drawCarouselSlide(
  ctx: RenderContext2D,
  source: HTMLImageElement | ImageBitmap,
  imgWidth: number,
  imgHeight: number,
  slideIndex: number,
  dims: CarouselExportDimensions,
  settings: DrawFrameSettings,
  previewRef = CANONICAL_PREVIEW_REF,
): Dimensions {
  const g = computeCarouselGeometry(
    imgWidth,
    imgHeight,
    dims.totalW,
    dims.totalH,
    dims.slideCount,
    settings,
    previewRef,
  );

  ctx.clearRect(0, 0, dims.slideW, dims.slideH);
  ctx.save();
  ctx.translate(-slideIndex * dims.slideW, 0);

  // 1. Continuous outer matte across totalW x totalH (rounded only at outer corners)
  ctx.fillStyle = settings.borderColor;
  if (settings.frameRounding > 0) {
    ctx.beginPath();
    drawRoundedRectPath(ctx, 0, 0, dims.totalW, dims.totalH, g.frameRadiusPx);
    ctx.fill();
    ctx.clip();
  } else {
    ctx.fillRect(0, 0, dims.totalW, dims.totalH);
  }

  // 2. Continuous matte shadow
  if (settings.shadowBlur > 0) {
    ctx.save();
    const rgb = hexToRgb(settings.borderColor);
    const shadowColorStr = isColorDark(rgb)
      ? `rgba(255, 255, 255, ${settings.shadowOpacity / 200})`
      : `rgba(0, 0, 0, ${settings.shadowOpacity / 100})`;

    ctx.shadowColor = shadowColorStr;
    ctx.shadowBlur = g.shadowBlurPx;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = g.shadowOffsetYPx;
    ctx.fillStyle = settings.borderColor;

    if (settings.imageRounding > 0) {
      ctx.beginPath();
      drawRoundedRectPath(ctx, g.drawX, g.drawY, g.drawW, g.drawH, g.imageRadiusPx);
      ctx.fill();
    } else {
      ctx.fillRect(g.drawX, g.drawY, g.drawW, g.drawH);
    }
    ctx.restore();
  }

  // 3. Clipped photo spanning seamlessly across internal seams
  ctx.save();
  if (settings.imageRounding > 0) {
    ctx.beginPath();
    drawRoundedRectPath(ctx, g.drawX, g.drawY, g.drawW, g.drawH, g.imageRadiusPx);
    ctx.clip();
  }
  ctx.drawImage(source, g.drawX, g.drawY, g.drawW, g.drawH);
  ctx.restore();

  ctx.restore();
  return { w: dims.slideW, h: dims.slideH };
}

/** Render a full-resolution HTMLCanvasElement on the main thread. */
export function renderHighResCanvas(
  source: HTMLImageElement | ImageBitmap,
  settings: FrameSettings,
  previewRef = CANONICAL_PREVIEW_REF,
  reusableCanvas: HTMLCanvasElement | null = null,
  captionSource?: PhotoCaptionSource,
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
    captionSource,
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
