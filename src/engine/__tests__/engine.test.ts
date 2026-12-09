import { describe, expect, it } from 'vitest';
import { DEFAULT_FRAME_SETTINGS } from '../../constants/framr';
import type { BatchItem } from '../../types/framr';
import { hexToRgb, isColorDark } from '../color';
import {
  formatCameraName,
  parseExifFromBuffer,
  resolveCaptionContent,
} from '../exif';
import {
  calculateCarouselExportDimensions,
  calculateExportDimensions,
  computeCaptionLayout,
  computeCarouselGeometry,
  computeFrameGeometry,
  computePreviewPaddingPercent,
  getBorderRatio,
  getCarouselSlideRatioValue,
  hasItemOverrides,
  reorderArray,
  resolveItemFrameSettings,
  suggestCarouselSlideCount,
} from '../layout';
import {
  crc32,
  createZipBlob,
  formatFilmstripFilename,
  getCarouselSlideFilename,
  getCarouselZipFilename,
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

function buildSyntheticJpegExifBuffer(littleEndian: boolean): ArrayBuffer {
  // Build minimal TIFF with IFD0 (Make, Model, ExifIFDPointer) + ExifIFD (ExposureTime, FNumber, ISO, DateTimeOriginal, FocalLength, LensModel)
  const buf = new ArrayBuffer(512);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);

  const writeStr = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      bytes[pos + i] = str.charCodeAt(i);
    }
    bytes[pos + str.length] = 0;
  };

  // JPEG SOI + APP1
  view.setUint16(0, 0xffd8, false);
  view.setUint16(2, 0xffe1, false);
  view.setUint16(4, 400, false); // APP1 length
  writeStr(6, 'Exif\0');
  bytes[11] = 0;

  const tiff = 12;
  view.setUint16(tiff, littleEndian ? 0x4949 : 0x4d4d, false);
  view.setUint16(tiff + 2, 0x002a, littleEndian);
  view.setUint32(tiff + 4, 8, littleEndian); // IFD0 at tiff + 8

  const ifd0 = tiff + 8;
  view.setUint16(ifd0, 3, littleEndian);

  let dataCursor = 240; // relative to tiff
  const writeIfdEntry = (
    base: number,
    idx: number,
    tag: number,
    type: number,
    count: number,
    valOrOffset: number,
  ) => {
    const e = base + 2 + idx * 12;
    view.setUint16(e, tag, littleEndian);
    view.setUint16(e + 2, type, littleEndian);
    view.setUint32(e + 4, count, littleEndian);
    if (type === 3 && count === 1) {
      view.setUint16(e + 8, valOrOffset, littleEndian);
    } else {
      view.setUint32(e + 8, valOrOffset, littleEndian);
    }
  };

  // Make = "FUJIFILM" (9 bytes)
  writeStr(tiff + dataCursor, 'FUJIFILM');
  writeIfdEntry(ifd0, 0, 0x010f, 2, 9, dataCursor);
  dataCursor += 12;

  // Model = "X-T5" (5 bytes)
  writeStr(tiff + dataCursor, 'X-T5');
  writeIfdEntry(ifd0, 1, 0x0110, 2, 5, dataCursor);
  dataCursor += 8;

  // ExifIFD at relative offset 100
  const exifRel = 100;
  writeIfdEntry(ifd0, 2, 0x8769, 4, 1, exifRel);
  view.setUint32(ifd0 + 2 + 3 * 12, 0, littleEndian);

  const exifIfd = tiff + exifRel;
  view.setUint16(exifIfd, 6, littleEndian);

  // ExposureTime 1/500
  view.setUint32(tiff + dataCursor, 1, littleEndian);
  view.setUint32(tiff + dataCursor + 4, 500, littleEndian);
  writeIfdEntry(exifIfd, 0, 0x829a, 5, 1, dataCursor);
  dataCursor += 8;

  // FNumber 14/10 (f/1.4)
  view.setUint32(tiff + dataCursor, 14, littleEndian);
  view.setUint32(tiff + dataCursor + 4, 10, littleEndian);
  writeIfdEntry(exifIfd, 1, 0x829d, 5, 1, dataCursor);
  dataCursor += 8;

  // ISO 160
  writeIfdEntry(exifIfd, 2, 0x8827, 3, 1, 160);

  // DateTimeOriginal
  const dateStr = '2026:12:09 10:15:00';
  writeStr(tiff + dataCursor, dateStr);
  writeIfdEntry(exifIfd, 3, 0x9003, 2, dateStr.length + 1, dataCursor);
  dataCursor += 24;

  // FocalLength 23/1
  view.setUint32(tiff + dataCursor, 23, littleEndian);
  view.setUint32(tiff + dataCursor + 4, 1, littleEndian);
  writeIfdEntry(exifIfd, 4, 0x920a, 5, 1, dataCursor);
  dataCursor += 8;

  // LensModel
  const lensStr = 'XF23mmF1.4 R LM WR';
  writeStr(tiff + dataCursor, lensStr);
  writeIfdEntry(exifIfd, 5, 0xa434, 2, lensStr.length + 1, dataCursor);

  return buf;
}

describe('EXIF parser and unified caption layout', () => {
  it('parses little-endian and big-endian JPEG APP1 EXIF headers cleanly', () => {
    for (const le of [true, false]) {
      const buf = buildSyntheticJpegExifBuffer(le);
      const parsed = parseExifFromBuffer(buf);
      expect(parsed).not.toBeNull();
      expect(parsed?.make).toBe('FUJIFILM');
      expect(parsed?.model).toBe('X-T5');
      expect(parsed?.exposureTimeSec).toBeCloseTo(1 / 500, 6);
      expect(parsed?.fNumber).toBeCloseTo(1.4, 4);
      expect(parsed?.iso).toBe(160);
      expect(parsed?.focalLengthMm).toBeCloseTo(23, 4);
      expect(parsed?.lensModel).toBe('XF23mmF1.4 R LM WR');
      expect(parsed?.dateTaken).toBe('2026:12:09 10:15:00');
    }
  });

  it('returns null gracefully on non-EXIF or truncated buffers', () => {
    expect(parseExifFromBuffer(new ArrayBuffer(0))).toBeNull();
    expect(parseExifFromBuffer(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer)).toBeNull();
  });

  it('normalizes and deduplicates camera make and model strings', () => {
    expect(formatCameraName('Canon', 'Canon EOS R5')).toBe('Canon EOS R5');
    expect(formatCameraName('NIKON CORPORATION', 'NIKON Z 6')).toBe('Nikon Z 6');
    expect(formatCameraName('SONY', 'ILCE-7M4')).toBe('Sony ILCE-7M4');
    expect(formatCameraName('FUJIFILM', 'X-T5')).toBe('Fujifilm X-T5');
  });

  it('resolves partial EXIF and manual overrides cleanly without dangling separators', () => {
    const settings = {
      ...DEFAULT_FRAME_SETTINGS,
      watermarkActive: true,
      captionLayout: 'split-gallery' as const,
      exifShowCamera: true,
      exifShowLens: true,
      exifShowExposure: true,
      exifShowDate: true,
    };

    const resolvedMissing = resolveCaptionContent(settings, null, undefined);
    expect(resolvedMissing.combinedExif).toBe('');
    expect(resolvedMissing.signatureText).toBe('© Your Name');
    expect(resolvedMissing.hasVisibleOutput).toBe(true);

    const resolvedOverride = resolveCaptionContent(settings, null, {
      camera: 'Leica M11',
      exposure: '35mm · f/2 · 1/250s · ISO 64',
    });
    expect(resolvedOverride.primaryExif).toBe('Leica M11');
    expect(resolvedOverride.secondaryExif).toBe('35mm · f/2 · 1/250s · ISO 64');
  });

  it('scales caption layout coordinates proportionally between preview and export', () => {
    const settings = {
      ...DEFAULT_FRAME_SETTINGS,
      watermarkActive: true,
      captionLayout: 'split-gallery' as const,
      watermarkSize: 2.2,
    };
    const exif = parseExifFromBuffer(buildSyntheticJpegExifBuffer(true));
    const resolved = resolveCaptionContent(settings, exif);

    const previewGeo = computeFrameGeometry(3000, 2000, 400, 500, settings);
    const exportGeo = computeFrameGeometry(3000, 2000, 1600, 2000, settings);

    const previewPlan = computeCaptionLayout(previewGeo, 400, 500, settings, resolved);
    const exportPlan = computeCaptionLayout(exportGeo, 1600, 2000, settings, resolved);

    expect(previewPlan.runs.length).toBe(3); // split EXIF top, EXIF bottom, signature right
    expect(exportPlan.runs.length).toBe(3);

    for (let i = 0; i < previewPlan.runs.length; i++) {
      expect(previewPlan.runs[i].x / 400).toBeCloseTo(exportPlan.runs[i].x / 1600, 5);
      expect(previewPlan.runs[i].y / 500).toBeCloseTo(exportPlan.runs[i].y / 2000, 5);
      expect(previewPlan.runs[i].fontSizePx / 500).toBeCloseTo(
        exportPlan.runs[i].fontSizePx / 2000,
        5,
      );
      expect(previewPlan.runs[i].maxWidthPx / 400).toBeCloseTo(
        exportPlan.runs[i].maxWidthPx / 1600,
        5,
      );
    }
  });
});

describe('carousel splitter geometry and filenames', () => {
  it('recommends slide counts from photo width and clamps to 2-5 slides', () => {
    expect(suggestCarouselSlideCount(0, 0, '4:5')).toBe(2);
    expect(suggestCarouselSlideCount(1000, 1250, '4:5')).toBe(2); // portrait clamped up to 2
    expect(suggestCarouselSlideCount(3000, 2000, '4:5')).toBe(2); // 1.5 / 0.8 = 1.875 -> 2
    expect(suggestCarouselSlideCount(3840, 2160, '4:5')).toBe(2); // 1.778 / 0.8 = 2.22 -> 2
    expect(suggestCarouselSlideCount(5400, 1800, '4:5')).toBe(4); // 3.0 / 0.8 = 3.75 -> 4
    expect(suggestCarouselSlideCount(5400, 1800, '1:1')).toBe(3); // 3.0 / 1.0 = 3
    expect(suggestCarouselSlideCount(8000, 1000, '1:1')).toBe(5); // 8.0 clamped to 5
  });

  it('solves lossless carousel slide dimensions for 4:5, 1:1, full bleed, and 5 slides', () => {
    // 4:5 portrait x 3 slides with borderSize=0 (full bleed)
    const bleed = calculateCarouselExportDimensions(3600, 1500, '4:5', 3, 0);
    expect(bleed.slideW / bleed.slideH).toBeCloseTo(0.8, 6);
    expect(bleed.totalW).toBe(bleed.slideW * 3);
    expect(bleed.totalW).toBeGreaterThanOrEqual(3600);
    expect(bleed.slideH).toBeGreaterThanOrEqual(1500);

    // 1:1 square x 4 slides with matte borderSize=20 (P=0.05 relative to slideH)
    const matted = calculateCarouselExportDimensions(4000, 1200, '1:1', 4, 20);
    expect(matted.slideW).toBe(matted.slideH);
    expect(matted.totalW).toBe(matted.slideW * 4);

    // Verify inner box covers 100% of original width and height when border=100 across 5 slides
    const maxBorder = calculateCarouselExportDimensions(5000, 1500, '4:5', 5, 100);
    expect(maxBorder.slideW / maxBorder.slideH).toBeCloseTo(getCarouselSlideRatioValue('4:5'), 6);
    const geom = computeCarouselGeometry(5000, 1500, maxBorder.totalW, maxBorder.totalH, 5, {
      ...DEFAULT_FRAME_SETTINGS,
      borderSize: 100,
    });
    expect(geom.boxW).toBeGreaterThanOrEqual(5000 - 2);
    expect(geom.boxH).toBeGreaterThanOrEqual(1500 - 2);
  });

  it('scales carousel strip geometry identically between live preview and high-res export', () => {
    const dims = calculateCarouselExportDimensions(4200, 1800, '4:5', 3, 25);
    const previewW = 720; // exact multiple of 3 slides
    const previewH = 300;
    const settings = {
      ...DEFAULT_FRAME_SETTINGS,
      borderSize: 25,
      imageScale: 94,
      verticalOffset: -4,
      frameRounding: 10,
      imageRounding: 6,
      shadowBlur: 12,
    };

    const preview = computeCarouselGeometry(4200, 1800, previewW, previewH, 3, settings);
    const highRes = computeCarouselGeometry(
      4200,
      1800,
      dims.totalW,
      dims.totalH,
      3,
      settings,
    );

    expect(preview.borderPx / previewH).toBeCloseTo(highRes.borderPx / dims.totalH, 5);
    expect(preview.drawX / previewW).toBeCloseTo(highRes.drawX / dims.totalW, 5);
    expect(preview.drawY / previewH).toBeCloseTo(highRes.drawY / dims.totalH, 5);
    expect(preview.drawW / previewW).toBeCloseTo(highRes.drawW / dims.totalW, 5);
    expect(preview.drawH / previewH).toBeCloseTo(highRes.drawH / dims.totalH, 5);
    expect(preview.frameRadiusPx / previewH).toBeCloseTo(highRes.frameRadiusPx / dims.totalH, 5);
    expect(preview.shadowBlurPx / previewH).toBeCloseTo(highRes.shadowBlurPx / dims.totalH, 5);
  });

  it('formats sequential zero-padded carousel slide and zip filenames', () => {
    expect(getCarouselSlideFilename('forest.panorama.jpg', 1, 'jpg')).toBe(
      'forest.panorama_slide_01.jpg',
    );
    expect(getCarouselSlideFilename('shot', 5, 'png')).toBe('shot_slide_05.png');
    expect(getCarouselZipFilename('forest.png', 3)).toBe('forest_carousel_3slides.zip');
  });
});
