import type {
  CaptionLayout,
  CaptionManualOverride,
  ExifMetadata,
  FrameSettings,
} from '../types/framr';

const EXIF_HEADER_SLICE_BYTES = 131072; // 128 KB covers APP1/eXIf metadata headers cleanly

const BRAND_NORMALIZATION: readonly [RegExp, string][] = [
  [/^NIKON CORPORATION$/i, 'Nikon'],
  [/^NIKON$/i, 'Nikon'],
  [/^CANON$/i, 'Canon'],
  [/^FUJIFILM$/i, 'Fujifilm'],
  [/^SONY$/i, 'Sony'],
  [/^OLYMPUS IMAGING CORP\.?$/i, 'Olympus'],
  [/^OM SYSTEM$/i, 'OM System'],
  [/^LEICA CAMERA AG$/i, 'Leica'],
  [/^RICOH IMAGING COMPANY, LTD\.?$/i, 'Ricoh'],
  [/^PANASONIC$/i, 'Panasonic'],
  [/^HASSELBLAD$/i, 'Hasselblad'],
  [/^APPLE$/i, 'Apple'],
];

function readAscii(
  view: DataView,
  start: number,
  length: number,
  maxEnd: number,
): string | undefined {
  if (start < 0 || length <= 0 || start + length > maxEnd) return undefined;
  let out = '';
  for (let i = 0; i < length; i++) {
    const code = view.getUint8(start + i);
    if (code === 0) break;
    if (code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    }
  }
  const trimmed = out.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readTagAscii(
  view: DataView,
  tiffStart: number,
  tiffEnd: number,
  entryOffset: number,
  count: number,
  littleEndian: boolean,
): string | undefined {
  if (count <= 0) return undefined;
  if (count <= 4) {
    return readAscii(view, entryOffset + 8, count, entryOffset + 12);
  }
  const relOffset = view.getUint32(entryOffset + 8, littleEndian);
  return readAscii(view, tiffStart + relOffset, count, tiffEnd);
}

function readTagShort(
  view: DataView,
  tiffStart: number,
  tiffEnd: number,
  entryOffset: number,
  count: number,
  littleEndian: boolean,
): number | undefined {
  if (count <= 0) return undefined;
  if (count <= 2) {
    return view.getUint16(entryOffset + 8, littleEndian);
  }
  const relOffset = view.getUint32(entryOffset + 8, littleEndian);
  const pos = tiffStart + relOffset;
  if (pos < tiffStart || pos + 2 > tiffEnd) return undefined;
  return view.getUint16(pos, littleEndian);
}

function readTagLong(
  view: DataView,
  tiffStart: number,
  tiffEnd: number,
  entryOffset: number,
  count: number,
  littleEndian: boolean,
): number | undefined {
  if (count <= 0) return undefined;
  if (count === 1) {
    return view.getUint32(entryOffset + 8, littleEndian);
  }
  const relOffset = view.getUint32(entryOffset + 8, littleEndian);
  const pos = tiffStart + relOffset;
  if (pos < tiffStart || pos + 4 > tiffEnd) return undefined;
  return view.getUint32(pos, littleEndian);
}

function readTagRational(
  view: DataView,
  tiffStart: number,
  tiffEnd: number,
  entryOffset: number,
  signed: boolean,
  littleEndian: boolean,
): number | undefined {
  const relOffset = view.getUint32(entryOffset + 8, littleEndian);
  const pos = tiffStart + relOffset;
  if (pos < tiffStart || pos + 8 > tiffEnd) return undefined;
  const num = signed ? view.getInt32(pos, littleEndian) : view.getUint32(pos, littleEndian);
  const den = signed ? view.getInt32(pos + 4, littleEndian) : view.getUint32(pos + 4, littleEndian);
  if (den === 0) return undefined;
  return num / den;
}

function findTiffBounds(view: DataView): { start: number; end: number } | null {
  const len = view.byteLength;
  if (len < 12) return null;

  // 1. JPEG (FF D8)
  if (view.getUint16(0, false) === 0xffd8) {
    let offset = 2;
    while (offset + 4 <= len) {
      if (view.getUint8(offset) !== 0xff) break;
      while (offset < len && view.getUint8(offset) === 0xff) {
        offset++;
      }
      if (offset >= len) break;
      const marker = view.getUint8(offset);
      offset++;

      if (marker === 0xd9 || marker === 0xda) break; // EOI / SOS
      if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd8)) continue;

      if (offset + 2 > len) break;
      const segLen = view.getUint16(offset, false);
      if (segLen < 2 || offset + segLen > len) break;

      // APP1 Exif\0\0
      if (
        marker === 0xe1 &&
        segLen >= 8 &&
        view.getUint32(offset + 2, false) === 0x45786966 &&
        view.getUint16(offset + 6, false) === 0x0000
      ) {
        return { start: offset + 8, end: offset + segLen };
      }

      offset += segLen;
    }
    return null;
  }

  // 2. PNG (89 50 4E 47 0D 0A 1A 0A)
  if (
    view.getUint32(0, false) === 0x89504e47 &&
    view.getUint32(4, false) === 0x0d0a1a0a
  ) {
    let offset = 8;
    while (offset + 12 <= len) {
      const chunkLen = view.getUint32(offset, false);
      const chunkType = view.getUint32(offset + 4, false);
      const dataStart = offset + 8;
      if (dataStart + chunkLen > len) break;

      if (chunkType === 0x65584966) {
        // 'eXIf'
        return { start: dataStart, end: dataStart + chunkLen };
      }
      if (chunkType === 0x49454e44) break; // 'IEND'
      offset = dataStart + chunkLen + 4;
    }
    return null;
  }

  // 3. WebP (RIFF....WEBP)
  if (
    view.getUint32(0, false) === 0x52494646 &&
    view.getUint32(8, false) === 0x57454250
  ) {
    let offset = 12;
    while (offset + 8 <= len) {
      const chunkType = view.getUint32(offset, false);
      const chunkLen = view.getUint32(offset + 4, true);
      const dataStart = offset + 8;
      if (dataStart + chunkLen > len) break;

      if (chunkType === 0x45584946) {
        // 'EXIF'
        const hasExifPrefix =
          chunkLen >= 6 &&
          view.getUint32(dataStart, false) === 0x45786966 &&
          view.getUint16(dataStart + 4, false) === 0x0000;
        return {
          start: hasExifPrefix ? dataStart + 6 : dataStart,
          end: dataStart + chunkLen,
        };
      }
      offset = dataStart + chunkLen + (chunkLen & 1);
    }
    return null;
  }

  return null;
}

function parseIfdEntries(
  view: DataView,
  tiffStart: number,
  tiffEnd: number,
  ifdOffset: number,
  littleEndian: boolean,
  onEntry: (tag: number, type: number, count: number, entryOffset: number) => void,
): void {
  const absIfd = tiffStart + ifdOffset;
  if (ifdOffset <= 0 || absIfd < tiffStart || absIfd + 2 > tiffEnd) return;
  const entryCount = view.getUint16(absIfd, littleEndian);
  for (let i = 0; i < entryCount; i++) {
    const entryOffset = absIfd + 2 + i * 12;
    if (entryOffset + 12 > tiffEnd) break;
    const tag = view.getUint16(entryOffset, littleEndian);
    const type = view.getUint16(entryOffset + 2, littleEndian);
    const count = view.getUint32(entryOffset + 4, littleEndian);
    onEntry(tag, type, count, entryOffset);
  }
}

/**
 * Parse embedded camera/lens/exposure EXIF metadata directly from an ArrayBuffer (JPEG, PNG, WebP).
 * Returns `null` when no EXIF segment or usable fields are present.
 */
export function parseExifFromBuffer(buffer: ArrayBuffer): ExifMetadata | null {
  try {
    const view = new DataView(buffer);
    const bounds = findTiffBounds(view);
    if (!bounds || bounds.end - bounds.start < 8) return null;

    const { start: tiffStart, end: tiffEnd } = bounds;
    const byteOrder = view.getUint16(tiffStart, false);
    let littleEndian: boolean;
    if (byteOrder === 0x4949) {
      littleEndian = true;
    } else if (byteOrder === 0x4d4d) {
      littleEndian = false;
    } else {
      return null;
    }

    if (view.getUint16(tiffStart + 2, littleEndian) !== 0x002a) {
      return null;
    }

    const ifd0Offset = view.getUint32(tiffStart + 4, littleEndian);
    const meta: ExifMetadata = {};
    let exifIfdOffset = 0;

    parseIfdEntries(view, tiffStart, tiffEnd, ifd0Offset, littleEndian, (tag, type, count, entryOffset) => {
      if (tag === 0x010f && type === 2) {
        meta.make = readTagAscii(view, tiffStart, tiffEnd, entryOffset, count, littleEndian);
      } else if (tag === 0x0110 && type === 2) {
        meta.model = readTagAscii(view, tiffStart, tiffEnd, entryOffset, count, littleEndian);
      } else if (tag === 0x8769 && (type === 4 || type === 3)) {
        const ptr =
          type === 3
            ? readTagShort(view, tiffStart, tiffEnd, entryOffset, count, littleEndian)
            : readTagLong(view, tiffStart, tiffEnd, entryOffset, count, littleEndian);
        if (ptr) exifIfdOffset = ptr;
      }
    });

    if (exifIfdOffset > 0) {
      let focal35Fallback: number | undefined;
      parseIfdEntries(
        view,
        tiffStart,
        tiffEnd,
        exifIfdOffset,
        littleEndian,
        (tag, type, count, entryOffset) => {
          if (tag === 0x829a && (type === 5 || type === 10)) {
            const val = readTagRational(
              view,
              tiffStart,
              tiffEnd,
              entryOffset,
              type === 10,
              littleEndian,
            );
            if (val !== undefined && val > 0) meta.exposureTimeSec = val;
          } else if (tag === 0x829d && (type === 5 || type === 10)) {
            const val = readTagRational(
              view,
              tiffStart,
              tiffEnd,
              entryOffset,
              type === 10,
              littleEndian,
            );
            if (val !== undefined && val > 0) meta.fNumber = val;
          } else if (tag === 0x8827 && type === 3) {
            const val = readTagShort(view, tiffStart, tiffEnd, entryOffset, count, littleEndian);
            if (val !== undefined && val > 0) meta.iso = val;
          } else if (tag === 0x9003 && type === 2) {
            meta.dateTaken = readTagAscii(view, tiffStart, tiffEnd, entryOffset, count, littleEndian);
          } else if (tag === 0x920a && (type === 5 || type === 10)) {
            const val = readTagRational(
              view,
              tiffStart,
              tiffEnd,
              entryOffset,
              type === 10,
              littleEndian,
            );
            if (val !== undefined && val > 0) meta.focalLengthMm = val;
          } else if (tag === 0xa405 && type === 3) {
            const val = readTagShort(view, tiffStart, tiffEnd, entryOffset, count, littleEndian);
            if (val !== undefined && val > 0) focal35Fallback = val;
          } else if (tag === 0xa434 && type === 2) {
            meta.lensModel = readTagAscii(view, tiffStart, tiffEnd, entryOffset, count, littleEndian);
          }
        },
      );

      if (meta.focalLengthMm === undefined && focal35Fallback !== undefined) {
        meta.focalLengthMm = focal35Fallback;
      }
    }

    const hasAny = Boolean(
      meta.make ||
        meta.model ||
        meta.lensModel ||
        meta.focalLengthMm !== undefined ||
        meta.fNumber !== undefined ||
        meta.exposureTimeSec !== undefined ||
        meta.iso !== undefined ||
        meta.dateTaken,
    );
    return hasAny ? meta : null;
  } catch {
    return null;
  }
}

/** Read and parse EXIF metadata from the header slice of a local File without loading full pixels. */
export async function parseExifFromFile(file: File): Promise<ExifMetadata | null> {
  try {
    const slice = file.slice(0, Math.min(file.size, EXIF_HEADER_SLICE_BYTES));
    const buffer = await slice.arrayBuffer();
    return parseExifFromBuffer(buffer);
  } catch {
    return null;
  }
}

function normalizeMake(rawMake: string): string {
  const trimmed = rawMake.trim();
  for (const [pattern, clean] of BRAND_NORMALIZATION) {
    if (pattern.test(trimmed)) return clean;
  }
  return trimmed;
}

/** Clean corporate suffixes and deduplicate redundant camera brand prefixes (e.g. Canon Canon EOS R5 -> Canon EOS R5). */
export function formatCameraName(make?: string, model?: string): string {
  const cleanModel = model?.trim() ?? '';
  const cleanMake = make ? normalizeMake(make) : '';

  if (!cleanModel && !cleanMake) return '';
  if (!cleanMake) return cleanModel;
  if (!cleanModel) return cleanMake;

  const lowerModel = cleanModel.toLowerCase();
  const lowerMake = cleanMake.toLowerCase();

  if (lowerModel.startsWith(lowerMake)) {
    // Preserve model while capitalizing normalized make prefix when model is ALL CAPS (e.g. NIKON Z 6 -> Nikon Z 6)
    const rest = cleanModel.slice(cleanMake.length);
    return `${cleanMake}${rest}`;
  }

  return `${cleanMake} ${cleanModel}`;
}

export function formatShutterSpeed(seconds?: number): string {
  if (seconds === undefined || seconds <= 0) return '';
  if (seconds < 1) {
    const denom = Math.round(1 / seconds);
    if (denom >= 2) return `1/${denom}s`;
  }
  return `${Number(seconds.toFixed(1))}s`;
}

export function formatExposureString(exif?: ExifMetadata | null): string {
  if (!exif) return '';
  const parts: string[] = [];

  if (exif.focalLengthMm !== undefined && exif.focalLengthMm > 0) {
    parts.push(`${Number(exif.focalLengthMm.toFixed(1))}mm`);
  }
  if (exif.fNumber !== undefined && exif.fNumber > 0) {
    parts.push(`f/${Number(exif.fNumber.toFixed(1))}`);
  }
  const shutter = formatShutterSpeed(exif.exposureTimeSec);
  if (shutter) {
    parts.push(shutter);
  }
  if (exif.iso !== undefined && exif.iso > 0) {
    parts.push(`ISO ${Math.round(exif.iso)}`);
  }

  return parts.join(' · ');
}

export function formatExifDate(dateTaken?: string): string {
  if (!dateTaken) return '';
  const match = /^(\d{4})[:\-/](\d{2})[:\-/](\d{2})/.exec(dateTaken.trim());
  if (!match) return dateTaken.trim();
  return `${match[1]}.${match[2]}.${match[3]}`;
}

export interface ResolvedCaption {
  layout: CaptionLayout;
  cameraText: string;
  lensText: string;
  exposureText: string;
  dateText: string;
  primaryExif: string;
  secondaryExif: string;
  combinedExif: string;
  signatureText: string;
  hasAnyExifSource: boolean;
  hasVisibleOutput: boolean;
}

export type CaptionSettingsSubset = Pick<
  FrameSettings,
  | 'watermarkActive'
  | 'watermarkText'
  | 'captionLayout'
  | 'exifShowCamera'
  | 'exifShowLens'
  | 'exifShowExposure'
  | 'exifShowDate'
>;

export function hasCaptionOverride(override?: CaptionManualOverride): boolean {
  if (!override) return false;
  return Boolean(
    override.camera?.trim() ||
      override.lens?.trim() ||
      override.exposure?.trim() ||
      override.date?.trim(),
  );
}

/**
 * Resolve the exact EXIF + Signature text lines for a photo, cleanly omitting empty tokens and separators.
 */
export function resolveCaptionContent(
  settings: CaptionSettingsSubset,
  exif?: ExifMetadata | null,
  override?: CaptionManualOverride,
): ResolvedCaption {
  const layout = settings.captionLayout ?? 'split-gallery';

  const parsedCamera = formatCameraName(exif?.make, exif?.model);
  const parsedLens = exif?.lensModel?.trim() ?? '';
  const parsedExposure = formatExposureString(exif);
  const parsedDate = formatExifDate(exif?.dateTaken);

  const rawCamera =
    override?.camera !== undefined && override.camera.trim() !== ''
      ? override.camera.trim()
      : parsedCamera;
  const rawLens =
    override?.lens !== undefined && override.lens.trim() !== ''
      ? override.lens.trim()
      : parsedLens;
  const rawExposure =
    override?.exposure !== undefined && override.exposure.trim() !== ''
      ? override.exposure.trim()
      : parsedExposure;
  const rawDate =
    override?.date !== undefined && override.date.trim() !== ''
      ? override.date.trim()
      : parsedDate;

  const cameraText = settings.exifShowCamera ? rawCamera : '';
  const lensText = settings.exifShowLens ? rawLens : '';
  const exposureText = settings.exifShowExposure ? rawExposure : '';
  const dateText = settings.exifShowDate ? rawDate : '';

  const primaryExif = [cameraText, lensText].filter(Boolean).join(' · ');
  const secondaryExif = [exposureText, dateText].filter(Boolean).join(' · ');
  const combinedExif = [primaryExif, secondaryExif].filter(Boolean).join(' · ');
  const signatureText = settings.watermarkText.trim();

  const hasAnyExifSource = Boolean(
    parsedCamera || parsedLens || parsedExposure || parsedDate || hasCaptionOverride(override),
  );

  let hasVisibleOutput = false;
  if (settings.watermarkActive) {
    if (layout === 'signature-only') {
      hasVisibleOutput = Boolean(signatureText);
    } else if (layout === 'exif-centered' || layout === 'exif-only') {
      hasVisibleOutput = Boolean(combinedExif);
    } else {
      hasVisibleOutput = Boolean(combinedExif || signatureText);
    }
  }

  return {
    layout,
    cameraText,
    lensText,
    exposureText,
    dateText,
    primaryExif,
    secondaryExif,
    combinedExif,
    signatureText,
    hasAnyExifSource,
    hasVisibleOutput,
  };
}
