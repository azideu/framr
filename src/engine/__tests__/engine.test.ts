import { describe, expect, it } from 'vitest';
import { DEFAULT_FRAME_SETTINGS } from '../../constants/framr';
import type { BatchItem } from '../../types/framr';
import { hexToRgb, isColorDark } from '../color';
import {
  calculateExportDimensions,
  computeFrameGeometry,
  computePreviewPaddingPercent,
  getBorderRatio,
  hasItemOverrides,
  reorderArray,
  resolveItemFrameSettings,
} from '../layout';
import {
  crc32,
  createZipBlob,
  formatFilmstripFilename,
  getUniqueFramedFilename,
} from '../zip';

describe('color utilities', () => {
  it('parses 6-digit, 3-digit, and invalid hex values', () => {
    expect(hexToRgb('#FFFFFF')).toEqual({ r: 255, g: 255, b: 255 });
    expect(hexToRgb('#0A0A0A')).toEqual({ r: 10, g: 10, b: 10 });
    expect(hexToRgb('#03f')).toEqual({ r: 0, g: 51, b: 255 });
    expect(hexToRgb('not-a-hex')).toEqual({ r: 255, g: 255, b: 255 });
  });

  it('classifies dark vs light colors accurately', () => {
    expect(isColorDark({ r: 10, g: 10, b: 10 })).toBe(true);
    expect(isColorDark({ r: 249, g: 246, b: 240 })).toBe(false);
    expect(isColorDark({ r: 255, g: 255, b: 255 })).toBe(false);
  });
});

describe('layout solver', () => {
  it('maps border size 0-100 to 0-0.25 per-side ratio', () => {
    expect(getBorderRatio(0)).toBe(0);
    expect(getBorderRatio(20)).toBe(0.05);
    expect(getBorderRatio(100)).toBe(0.25);
  });

  it('solves export dimensions for original, 1:1, 4:5, and 9:16 ratios', () => {
    // Original ratio: 1000x500 with borderSize=20 (P=0.05, 1-2P=0.9)
    expect(calculateExportDimensions(900, 450, 'original', 20)).toEqual({ w: 1000, h: 500 });

    // Square 1:1 landscape & portrait
    expect(calculateExportDimensions(1800, 1200, '1:1', 20)).toEqual({ w: 2000, h: 2000 });
    expect(calculateExportDimensions(1200, 1800, '1:1', 20)).toEqual({ w: 2000, h: 2000 });

    // Portrait 4:5 (targetRatio = 0.8)
    const dims45 = calculateExportDimensions(2000, 1500, '4:5', 20);
    expect(dims45.h).toBe(Math.round(2000 / (0.8 - 0.1)));
    expect(dims45.w).toBe(Math.round(dims45.h * 0.8));

    // Extreme 9:16 + borderSize=100 (P=0.25 -> 0.5625 - 0.5 = 0.0625 >= 0.05)
    // and clamped edge case if borderSize=120
    const dims916 = calculateExportDimensions(1000, 1000, '9:16', 120);
    expect(dims916.w).toBeGreaterThan(0);
    expect(dims916.h).toBeGreaterThan(0);
  });

  it('computes preview padding percentage scaled by width-to-longest ratio', () => {
    expect(computePreviewPaddingPercent(2000, 1000, '1:1', 20)).toBeCloseTo(5);
    expect(computePreviewPaddingPercent(2000, 1000, '4:5', 20)).toBeCloseTo((0.05 / 0.8) * 100);
    expect(computePreviewPaddingPercent(1000, 2000, 'original', 20)).toBeCloseTo(
      (0.05 / 0.5) * 100,
    );
  });

  it('detects and resolves per-photo framing overrides without mutating base settings', () => {
    const baseItem: BatchItem = {
      id: 1,
      file: null,
      src: 'a.png',
      thumbUrl: null,
      isObjectUrl: false,
      name: 'a.png',
      status: 'idle',
    };
    expect(hasItemOverrides(baseItem)).toBe(false);
    expect(resolveItemFrameSettings(DEFAULT_FRAME_SETTINGS, baseItem)).toBe(
      DEFAULT_FRAME_SETTINGS,
    );

    const partialItem: BatchItem = {
      ...baseItem,
      overrides: { verticalOffset: -8 },
    };
    expect(hasItemOverrides(partialItem)).toBe(true);
    const resolved = resolveItemFrameSettings(DEFAULT_FRAME_SETTINGS, partialItem);
    expect(resolved.verticalOffset).toBe(-8);
    expect(resolved.imageScale).toBe(DEFAULT_FRAME_SETTINGS.imageScale);
    expect(DEFAULT_FRAME_SETTINGS.verticalOffset).toBe(0);
  });

  it('reorders arrays immutably and handles edge indices', () => {
    expect(reorderArray(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(reorderArray(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(reorderArray(['a', 'b'], 0, 0)).toEqual(['a', 'b']);
    expect(reorderArray(['a', 'b'], -1, 1)).toEqual(['a', 'b']);
  });

  it('computes WYSIWYG geometry identically at preview and high-res export scales', () => {
    const settings = {
      ...DEFAULT_FRAME_SETTINGS,
      borderSize: 40,
      imageScale: 95,
      verticalOffset: -5,
      frameRounding: 12,
      imageRounding: 8,
      shadowBlur: 10,
      watermarkFont: 'Alex Brush' as const,
      watermarkPosition: 'bottom-right' as const,
      watermarkSize: 2.5,
    };

    const preview = computeFrameGeometry(3000, 2000, 400, 500, settings);
    const highRes = computeFrameGeometry(3000, 2000, 1600, 2000, settings);

    expect(preview.drawW / 400).toBeCloseTo(highRes.drawW / 1600, 5);
    expect(preview.drawH / 500).toBeCloseTo(highRes.drawH / 2000, 5);
    expect(preview.drawX / 400).toBeCloseTo(highRes.drawX / 1600, 5);
    expect(preview.drawY / 500).toBeCloseTo(highRes.drawY / 2000, 5);
    expect(preview.frameRadiusPx / 500).toBeCloseTo(highRes.frameRadiusPx / 2000, 5);
    expect(preview.imageRadiusPx / 500).toBeCloseTo(highRes.imageRadiusPx / 2000, 5);
    expect(preview.shadowBlurPx / 500).toBeCloseTo(highRes.shadowBlurPx / 2000, 5);
    expect(preview.shadowOffsetYPx / 500).toBeCloseTo(highRes.shadowOffsetYPx / 2000, 5);
    expect(preview.watermarkFontSizePx / 500).toBeCloseTo(highRes.watermarkFontSizePx / 2000, 5);
    expect(preview.watermarkX / 400).toBeCloseTo(highRes.watermarkX / 1600, 5);
    expect(preview.watermarkY / 500).toBeCloseTo(highRes.watermarkY / 2000, 5);
    expect(highRes.watermarkFontSizePx).toBeCloseTo(2000 * 0.025 * 1.2, 5);
  });
});

describe('zip and filename helpers', () => {
  it('generates collision-free framed filenames', () => {
    const used = new Set<string>();
    expect(getUniqueFramedFilename('photo.jpg', 'jpg', used)).toBe('photo_framed.jpg');
    expect(getUniqueFramedFilename('photo.png', 'jpg', used)).toBe('photo_framed_2.jpg');
    expect(getUniqueFramedFilename('noext', 'png', used)).toBe('noext_framed.png');
  });

  it('middle-truncates long camera filenames while preserving trailing digits and extension', () => {
    expect(formatFilmstripFilename('DJI_0173.jpg')).toBe('DJI_0173.jpg');
    const truncated = formatFilmstripFilename('DJI_20260830131952_0080_D.jpg');
    expect(truncated.length).toBeLessThanOrEqual(14);
    expect(truncated.endsWith('0080_D.jpg')).toBe(true);
    expect(truncated).toContain('…');

    const noExt = formatFilmstripFilename('very_long_filename_without_extension');
    expect(noExt.length).toBeLessThanOrEqual(14);
    expect(noExt).toContain('…');
  });

  it('computes standard CRC32 for 123456789', () => {
    const bytes = new TextEncoder().encode('123456789');
    expect(crc32(bytes)).toBe(0xcbf43926);
  });

  it('creates a valid PKWARE STORE ZIP archive with headers and payload', async () => {
    const payload = new TextEncoder().encode('hello framr');
    const blob = createZipBlob([{ name: 'hello.txt', data: payload }]);
    expect(blob.type).toBe('application/zip');

    const buf = await blob.arrayBuffer();
    const view = new DataView(buf);
    const bytes = new Uint8Array(buf);

    // Local file header signature 0x04034b50
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    // EOCD signature 0x06054b50 at the final 22 bytes
    expect(view.getUint32(bytes.length - 22, true)).toBe(0x06054b50);
    expect(view.getUint16(bytes.length - 14, true)).toBe(1);

    // Payload starts after 30-byte local header + 9-byte filename
    const decoded = new TextDecoder().decode(bytes.slice(39, 39 + payload.length));
    expect(decoded).toBe('hello framr');
  });
});
