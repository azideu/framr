import { describe, expect, it } from 'vitest';
import { hexToRgb, isColorDark } from '../color';
import {
  calculateExportDimensions,
  computePreviewPaddingPercent,
  getBorderRatio,
} from '../layout';
import { crc32, createZipBlob, getUniqueFramedFilename } from '../zip';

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
});

describe('zip and filename helpers', () => {
  it('generates collision-free framed filenames', () => {
    const used = new Set<string>();
    expect(getUniqueFramedFilename('photo.jpg', 'jpg', used)).toBe('photo_framed.jpg');
    expect(getUniqueFramedFilename('photo.png', 'jpg', used)).toBe('photo_framed_2.jpg');
    expect(getUniqueFramedFilename('noext', 'png', used)).toBe('noext_framed.png');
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
