export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

/** Expand 3-digit or 6-digit hex colors into RGB channels, defaulting to white. */
export function hexToRgb(hex: string): RgbColor {
  const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
  const fullHex = hex.replace(shorthandRegex, (_m, r: string, g: string, b: string) => r + r + g + g + b + b);
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(fullHex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : { r: 255, g: 255, b: 255 };
}

/** Return true when relative luminance falls below the midpoint threshold. */
export function isColorDark(rgb: RgbColor): boolean {
  const luminance = 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b;
  return luminance < 128;
}
