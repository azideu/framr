export interface ZipEntry {
  name: string;
  data: Uint8Array;
  crc?: number;
}

export const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

/** Compute IEEE 802.3 CRC-32 checksum for a byte buffer. */
export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Encode a JavaScript Date into MS-DOS packed time and date fields. */
export function encodeDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getFullYear());
  const dosTime =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((date.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

/** Build a zero-dependency PKWARE STORE (method 0) ZIP archive Blob. */
export function createZipBlob(entries: ZipEntry[]): Blob {
  const encoder = new TextEncoder();
  const now = encodeDosDateTime(new Date());
  const localParts: BlobPart[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const crc = entry.crc !== undefined ? entry.crc : crc32(data);

    // Local File Header (30 bytes + filename)
    const localHeader = new ArrayBuffer(30);
    const lv = new DataView(localHeader);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag (bit 11)
    lv.setUint16(8, 0, true); // Compression method: 0 (STORE)
    lv.setUint16(10, now.dosTime, true);
    lv.setUint16(12, now.dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);

    localParts.push(new Uint8Array(localHeader), nameBytes, new Uint8Array(data));

    // Central Directory File Header (46 bytes + filename)
    const centralHeader = new ArrayBuffer(46);
    const cv = new DataView(centralHeader);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, now.dosTime, true);
    cv.setUint16(14, now.dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);

    centralParts.push(new Uint8Array(centralHeader), nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }

  const centralDirSize = centralParts.reduce((sum, part) => sum + part.length, 0);

  // End of Central Directory Record (22 bytes)
  const eocd = new ArrayBuffer(22);
  const ev = new DataView(eocd);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralDirSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], {
    type: 'application/zip',
  });
}

/** Generate a unique `_framed.<ext>` filename within a batch export set. */
export function getUniqueFramedFilename(
  originalName: string,
  extension: string,
  usedNames: Set<string>,
): string {
  const dotIdx = originalName.lastIndexOf('.');
  const base = (dotIdx > 0 ? originalName.substring(0, dotIdx) : originalName) || 'image';
  let candidate = `${base}_framed.${extension}`;
  let suffix = 2;
  while (usedNames.has(candidate)) {
    candidate = `${base}_framed_${suffix}.${extension}`;
    suffix++;
  }
  usedNames.add(candidate);
  return candidate;
}

/** Generate zero-padded sequential filename for an Instagram carousel slide (e.g. photo_slide_01.jpg). */
export function getCarouselSlideFilename(
  originalName: string,
  slideNumber: number,
  extension: string,
): string {
  const dotIdx = originalName.lastIndexOf('.');
  const base = (dotIdx > 0 ? originalName.substring(0, dotIdx) : originalName) || 'photo';
  const padded = String(Math.max(1, slideNumber)).padStart(2, '0');
  return `${base}_slide_${padded}.${extension}`;
}

/** Generate a descriptive ZIP archive filename for a carousel export. */
export function getCarouselZipFilename(originalName: string, slideCount: number): string {
  const dotIdx = originalName.lastIndexOf('.');
  const base = (dotIdx > 0 ? originalName.substring(0, dotIdx) : originalName) || 'photo';
  return `${base}_carousel_${slideCount}slides.zip`;
}

/**
 * Middle-truncate long camera filenames (e.g. DJI_20260830131952_0080_D.jpg -> DJI…0080_D.jpg)
 * so distinguishing trailing frame digits and extensions remain visible in compact filmstrip tiles.
 */
export function formatFilmstripFilename(name: string, maxChars = 14): string {
  if (name.length <= maxChars) return name;

  const dotIdx = name.lastIndexOf('.');
  const hasExt = dotIdx > 0 && dotIdx < name.length - 1;
  const ext = hasExt ? name.slice(dotIdx) : '';
  const stem = hasExt ? name.slice(0, dotIdx) : name;

  const available = maxChars - ext.length - 1; // 1 for ellipsis
  if (available <= 2) {
    return `${name.slice(0, Math.max(maxChars - 1, 1))}…`;
  }

  const tailLen = Math.min(Math.max(Math.ceil(available * 0.6), 4), stem.length - 1);
  const headLen = Math.max(available - tailLen, 2);

  if (headLen + tailLen >= stem.length) return name;
  return `${stem.slice(0, headLen)}…${stem.slice(stem.length - tailLen)}${ext}`;
}

/** Trigger a browser file download for a Blob and revoke the object URL shortly after. */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
