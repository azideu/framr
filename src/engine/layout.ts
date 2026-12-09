import type {
  BatchItem,
  CanvasRatio,
  CarouselExportDimensions,
  CarouselSlideCount,
  CarouselSlideRatio,
  FrameSettings,
  WatermarkFont,
  WatermarkPosition,
} from '../types/framr';
import type { ResolvedCaption } from './exif';

export interface Dimensions {
  w: number;
  h: number;
}

export const CANONICAL_PREVIEW_REF = 500;

export interface FrameGeometrySettings {
  borderSize: number;
  imageScale: number;
  verticalOffset: number;
  frameRounding: number;
  imageRounding: number;
  shadowBlur: number;
  watermarkFont?: WatermarkFont;
  watermarkPosition?: WatermarkPosition;
  watermarkSize?: number;
}

export interface FrameGeometry {
  longestSide: number;
  scaleFactor: number;
  borderPx: number;
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
  frameRadiusPx: number;
  imageRadiusPx: number;
  shadowBlurPx: number;
  shadowOffsetYPx: number;
  watermarkFontSizePx: number;
  watermarkX: number;
  watermarkY: number;
}

/** Maps Whitagram-compatible 0-100 border scale to per-side longest-axis fraction (0.00-0.25). */
export function getBorderRatio(borderSize: number): number {
  return borderSize / 400;
}

/**
 * Compute unified WYSIWYG frame geometry for both live preview boxes and high-res canvas exports.
 */
export function computeFrameGeometry(
  imgWidth: number,
  imgHeight: number,
  canvasW: number,
  canvasH: number,
  settings: FrameGeometrySettings,
  previewRef = CANONICAL_PREVIEW_REF,
): FrameGeometry {
  const safeW = Math.max(canvasW, 1);
  const safeH = Math.max(canvasH, 1);
  const safeImgW = Math.max(imgWidth, 1);
  const safeImgH = Math.max(imgHeight, 1);
  const safeRef = Math.max(previewRef, 1);

  const longestSide = Math.max(safeW, safeH);
  const scaleFactor = longestSide / safeRef;
  const borderPx = longestSide * getBorderRatio(settings.borderSize);

  const boxX = borderPx;
  const boxY = borderPx;
  const boxW = Math.max(safeW - 2 * borderPx, 1);
  const boxH = Math.max(safeH - 2 * borderPx, 1);

  const imageRatio = safeImgW / safeImgH;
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

  const frameRadiusPx = settings.frameRounding * scaleFactor;
  const imageRadiusPx = settings.imageRounding * scaleFactor;
  const shadowBlurPx = settings.shadowBlur * scaleFactor;
  const shadowOffsetYPx = shadowBlurPx * 0.3;

  const watermarkSize = settings.watermarkSize ?? 2.0;
  const watermarkFont = settings.watermarkFont ?? 'EB Garamond';
  const watermarkPosition = settings.watermarkPosition ?? 'bottom-center';

  const baseFontPx = longestSide * (watermarkSize / 100);
  const watermarkFontSizePx = watermarkFont === 'Alex Brush' ? baseFontPx * 1.2 : baseFontPx;
  const marginX = safeW * 0.04;
  const watermarkY = safeH - longestSide * 0.025;
  const watermarkX =
    watermarkPosition === 'bottom-left'
      ? marginX
      : watermarkPosition === 'bottom-right'
        ? safeW - marginX
        : safeW / 2;

  return {
    longestSide,
    scaleFactor,
    borderPx,
    boxX,
    boxY,
    boxW,
    boxH,
    drawX,
    drawY,
    drawW,
    drawH,
    frameRadiusPx,
    imageRadiusPx,
    shadowBlurPx,
    shadowOffsetYPx,
    watermarkFontSizePx,
    watermarkX,
    watermarkY,
  };
}

/** Return the numeric width/height aspect ratio for a carousel slide ratio preset. */
export function getCarouselSlideRatioValue(ratio: CarouselSlideRatio): number {
  return ratio === '4:5' ? 4 / 5 : 1;
}

/** Recommend an Instagram carousel slide count (2–5) from the photo's natural aspect ratio. */
export function suggestCarouselSlideCount(
  imgWidth: number,
  imgHeight: number,
  slideRatio: CarouselSlideRatio,
): CarouselSlideCount {
  if (imgWidth <= 0 || imgHeight <= 0) {
    return 2;
  }
  const imageAspect = imgWidth / imgHeight;
  const slideAspect = getCarouselSlideRatioValue(slideRatio);
  const rawCount = Math.round(imageAspect / slideAspect);
  const clamped = Math.max(2, Math.min(5, rawCount));
  return clamped as CarouselSlideCount;
}

/**
 * Solve lossless per-slide and continuous strip dimensions for Carousel mode.
 * Outer matte fraction scales from single-slide height (`slideH`) so borders remain
 * consistent with Single mode rather than collapsing across 4-5 slides.
 */
export function calculateCarouselExportDimensions(
  imgWidth: number,
  imgHeight: number,
  slideRatio: CarouselSlideRatio,
  slideCount: CarouselSlideCount,
  borderSize: number,
): CarouselExportDimensions {
  if (imgWidth <= 0 || imgHeight <= 0) {
    return { slideW: 0, slideH: 0, totalW: 0, totalH: 0, slideCount };
  }

  const P = getBorderRatio(borderSize);
  const slideAspect = getCarouselSlideRatioValue(slideRatio);
  const innerWFactor = Math.max(slideCount * slideAspect - 2 * P, 0.1);
  const innerHFactor = Math.max(1 - 2 * P, 0.1);
  const rawSlideH = Math.max(imgWidth / innerWFactor, imgHeight / innerHFactor);

  let slideH: number;
  let slideW: number;
  if (slideRatio === '4:5') {
    slideH = Math.max(5, Math.ceil(rawSlideH / 5) * 5);
    slideW = (slideH / 5) * 4;
  } else {
    slideH = Math.max(1, Math.ceil(rawSlideH));
    slideW = slideH;
  }

  return {
    slideW,
    slideH,
    totalW: slideW * slideCount,
    totalH: slideH,
    slideCount,
  };
}

/**
 * Compute unified WYSIWYG geometry for a continuous multi-slide carousel strip
 * (`totalW x totalH`), scaling borders, radii, and shadows from single-slide dimensions.
 */
export function computeCarouselGeometry(
  imgWidth: number,
  imgHeight: number,
  totalW: number,
  totalH: number,
  slideCount: CarouselSlideCount,
  settings: FrameGeometrySettings,
  previewRef = CANONICAL_PREVIEW_REF,
): FrameGeometry {
  const safeTotalW = Math.max(totalW, 1);
  const safeTotalH = Math.max(totalH, 1);
  const safeImgW = Math.max(imgWidth, 1);
  const safeImgH = Math.max(imgHeight, 1);
  const safeRef = Math.max(previewRef, 1);

  const slideW = safeTotalW / Math.max(slideCount, 1);
  const slideLongestSide = Math.max(slideW, safeTotalH);
  const scaleFactor = slideLongestSide / safeRef;
  const borderPx = slideLongestSide * getBorderRatio(settings.borderSize);

  const boxX = borderPx;
  const boxY = borderPx;
  const boxW = Math.max(safeTotalW - 2 * borderPx, 1);
  const boxH = Math.max(safeTotalH - 2 * borderPx, 1);

  const imageRatio = safeImgW / safeImgH;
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

  const frameRadiusPx = settings.frameRounding * scaleFactor;
  const imageRadiusPx = settings.imageRounding * scaleFactor;
  const shadowBlurPx = settings.shadowBlur * scaleFactor;
  const shadowOffsetYPx = shadowBlurPx * 0.3;

  return {
    longestSide: slideLongestSide,
    scaleFactor,
    borderPx,
    boxX,
    boxY,
    boxW,
    boxH,
    drawX,
    drawY,
    drawW,
    drawH,
    frameRadiusPx,
    imageRadiusPx,
    shadowBlurPx,
    shadowOffsetYPx,
    watermarkFontSizePx: 0,
    watermarkX: safeTotalW / 2,
    watermarkY: safeTotalH,
  };
}

/** Solve lossless export canvas dimensions that preserve 100% of the source photo pixels. */
export function calculateExportDimensions(
  imgWidth: number,
  imgHeight: number,
  canvasRatio: CanvasRatio,
  borderSize: number,
): Dimensions {
  if (imgWidth <= 0 || imgHeight <= 0) {
    return { w: 0, h: 0 };
  }

  const W = imgWidth;
  const H = imgHeight;
  const P = getBorderRatio(borderSize);

  let canvasW = W;
  let canvasH = H;

  if (canvasRatio === 'original') {
    canvasW = Math.round(W / (1 - 2 * P));
    canvasH = Math.round(H / (1 - 2 * P));
  } else {
    const ratioParts = canvasRatio.split(':');
    const targetRatio = parseInt(ratioParts[0], 10) / parseInt(ratioParts[1], 10);

    if (targetRatio === 1) {
      if (W >= H) {
        canvasW = canvasH = Math.round(W / (1 - 2 * P));
      } else {
        canvasW = canvasH = Math.round(H / (1 - 2 * P));
      }
    } else {
      // Clamp denominator so extreme 9:16 + high border never produces zero/negative width
      const innerBoxRatioDenom = Math.max(targetRatio - 2 * P, 0.05);
      const innerBoxRatio = innerBoxRatioDenom / (1 - 2 * P);
      const imageRatio = W / H;

      if (imageRatio >= innerBoxRatio) {
        canvasH = Math.round(W / innerBoxRatioDenom);
        canvasW = Math.round(canvasH * targetRatio);
      } else {
        canvasH = Math.round(H / (1 - 2 * P));
        canvasW = Math.round(canvasH * targetRatio);
      }
    }
  }

  return { w: canvasW, h: canvasH };
}

/** Compute live CSS padding percentage relative to box width so border matches longest-side fraction. */
export function computePreviewPaddingPercent(
  imgWidth: number,
  imgHeight: number,
  canvasRatio: CanvasRatio,
  borderSize: number,
): number {
  const P = getBorderRatio(borderSize);
  let widthToLongest = 1;

  if (canvasRatio === '4:5') {
    widthToLongest = 4 / 5;
  } else if (canvasRatio === '9:16') {
    widthToLongest = 9 / 16;
  } else if (canvasRatio === 'original' && imgHeight > imgWidth && imgHeight > 0) {
    widthToLongest = imgWidth / imgHeight;
  }

  return (P / widthToLongest) * 100;
}

export interface CaptionTextRun {
  key: string;
  text: string;
  x: number;
  y: number;
  maxWidthPx: number;
  fontSizePx: number;
  align: 'left' | 'center' | 'right';
  opacityMultiplier: number;
  fontKind: 'signature' | 'exif-primary' | 'exif-secondary';
}

export interface CaptionRenderPlan {
  runs: CaptionTextRun[];
}

export type CaptionLayoutSettings = Pick<
  FrameSettings,
  'watermarkActive' | 'watermarkFont' | 'watermarkPosition' | 'watermarkSize'
>;

/**
 * Compute exact WYSIWYG coordinates, font sizes, and max-width clamps for all 4 Caption & Signature layouts.
 */
export function computeCaptionLayout(
  geometry: FrameGeometry,
  canvasW: number,
  canvasH: number,
  settings: CaptionLayoutSettings,
  resolved: ResolvedCaption,
): CaptionRenderPlan {
  if (!settings.watermarkActive || !resolved.hasVisibleOutput) {
    return { runs: [] };
  }

  const longestSide = geometry.longestSide;
  const baseFontPx = longestSide * ((settings.watermarkSize ?? 2.0) / 100);
  const sigFontPx =
    settings.watermarkFont === 'Alex Brush' ? baseFontPx * 1.2 : baseFontPx;
  const exifPrimaryPx = baseFontPx * 0.78;
  const exifSecondaryPx = baseFontPx * 0.68;

  const marginX = canvasW * 0.04;
  const bottomBaselineY = canvasH - longestSide * 0.025;
  const safeFullWidth = Math.max(canvasW * 0.92, 1);
  const runs: CaptionTextRun[] = [];

  if (resolved.layout === 'signature-only') {
    if (resolved.signatureText) {
      const pos = settings.watermarkPosition ?? 'bottom-center';
      const align =
        pos === 'bottom-left' ? 'left' : pos === 'bottom-right' ? 'right' : 'center';
      runs.push({
        key: 'sig',
        text: resolved.signatureText,
        x: geometry.watermarkX,
        y: bottomBaselineY,
        maxWidthPx: safeFullWidth,
        fontSizePx: sigFontPx,
        align,
        opacityMultiplier: 1,
        fontKind: 'signature',
      });
    }
    return { runs };
  }

  if (resolved.layout === 'exif-only') {
    if (resolved.combinedExif) {
      const pos = settings.watermarkPosition ?? 'bottom-center';
      const align =
        pos === 'bottom-left' ? 'left' : pos === 'bottom-right' ? 'right' : 'center';
      runs.push({
        key: 'exif-single',
        text: resolved.combinedExif,
        x: geometry.watermarkX,
        y: bottomBaselineY,
        maxWidthPx: safeFullWidth,
        fontSizePx: exifPrimaryPx,
        align,
        opacityMultiplier: 0.92,
        fontKind: 'exif-primary',
      });
    }
    return { runs };
  }

  if (resolved.layout === 'exif-centered') {
    const lines = [resolved.primaryExif, resolved.secondaryExif].filter(Boolean);
    if (lines.length === 1) {
      runs.push({
        key: 'exif-plaque-1',
        text: lines[0],
        x: canvasW / 2,
        y: bottomBaselineY,
        maxWidthPx: safeFullWidth,
        fontSizePx: resolved.primaryExif ? exifPrimaryPx : exifSecondaryPx,
        align: 'center',
        opacityMultiplier: resolved.primaryExif ? 0.95 : 0.78,
        fontKind: resolved.primaryExif ? 'exif-primary' : 'exif-secondary',
      });
    } else if (lines.length === 2) {
      const lineStep = baseFontPx * 0.95;
      runs.push({
        key: 'exif-plaque-top',
        text: lines[0],
        x: canvasW / 2,
        y: bottomBaselineY - lineStep * 0.55,
        maxWidthPx: safeFullWidth,
        fontSizePx: exifPrimaryPx,
        align: 'center',
        opacityMultiplier: 0.95,
        fontKind: 'exif-primary',
      });
      runs.push({
        key: 'exif-plaque-bottom',
        text: lines[1],
        x: canvasW / 2,
        y: bottomBaselineY + lineStep * 0.45,
        maxWidthPx: safeFullWidth,
        fontSizePx: exifSecondaryPx,
        align: 'center',
        opacityMultiplier: 0.78,
        fontKind: 'exif-secondary',
      });
    }
    return { runs };
  }

  // split-gallery: EXIF on bottom-left (1 or 2 lines), Signature on bottom-right
  const hasExif = Boolean(resolved.primaryExif || resolved.secondaryExif);
  const hasSig = Boolean(resolved.signatureText);
  const leftMaxW = hasSig ? Math.max(canvasW * 0.58, 1) : safeFullWidth;
  const rightMaxW = hasExif ? Math.max(canvasW * 0.3, 1) : safeFullWidth;

  const exifLines = [resolved.primaryExif, resolved.secondaryExif].filter(Boolean);
  if (exifLines.length === 1) {
    runs.push({
      key: 'split-exif-1',
      text: exifLines[0],
      x: marginX,
      y: bottomBaselineY,
      maxWidthPx: leftMaxW,
      fontSizePx: resolved.primaryExif ? exifPrimaryPx : exifSecondaryPx,
      align: 'left',
      opacityMultiplier: resolved.primaryExif ? 0.95 : 0.78,
      fontKind: resolved.primaryExif ? 'exif-primary' : 'exif-secondary',
    });
  } else if (exifLines.length === 2) {
    const lineStep = baseFontPx * 0.95;
    runs.push({
      key: 'split-exif-top',
      text: exifLines[0],
      x: marginX,
      y: bottomBaselineY - lineStep * 0.55,
      maxWidthPx: leftMaxW,
      fontSizePx: exifPrimaryPx,
      align: 'left',
      opacityMultiplier: 0.95,
      fontKind: 'exif-primary',
    });
    runs.push({
      key: 'split-exif-bottom',
      text: exifLines[1],
      x: marginX,
      y: bottomBaselineY + lineStep * 0.45,
      maxWidthPx: leftMaxW,
      fontSizePx: exifSecondaryPx,
      align: 'left',
      opacityMultiplier: 0.78,
      fontKind: 'exif-secondary',
    });
  }

  if (hasSig) {
    runs.push({
      key: 'split-sig',
      text: resolved.signatureText,
      x: canvasW - marginX,
      y: bottomBaselineY,
      maxWidthPx: rightMaxW,
      fontSizePx: sigFontPx,
      align: 'right',
      opacityMultiplier: 1,
      fontKind: 'signature',
    });
  }

  return { runs };
}

/** Return true when a batch item carries any per-photo framing override. */
export function hasItemOverrides(item?: BatchItem | null): boolean {
  if (!item?.overrides) return false;
  return item.overrides.imageScale !== undefined || item.overrides.verticalOffset !== undefined;
}

/** Merge a batch item's per-photo framing overrides on top of the shared frame settings. */
export function resolveItemFrameSettings(
  base: FrameSettings,
  item?: BatchItem | null,
): FrameSettings {
  if (!item?.overrides) return base;
  return {
    ...base,
    imageScale: item.overrides.imageScale ?? base.imageScale,
    verticalOffset: item.overrides.verticalOffset ?? base.verticalOffset,
  };
}

/** Move an item from `fromIndex` to `toIndex` without mutating the source array. */
export function reorderArray<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}
