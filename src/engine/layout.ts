import type { CanvasRatio } from '../types/framr';

export interface Dimensions {
  w: number;
  h: number;
}

/** Maps Whitagram-compatible 0-100 border scale to per-side longest-axis fraction (0.00-0.25). */
export function getBorderRatio(borderSize: number): number {
  return borderSize / 400;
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
