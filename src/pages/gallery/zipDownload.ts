// biome-ignore-all lint/suspicious/noBitwiseOperators: a CRC-32 is bit manipulation by definition
import { downloadName, type GalleryItem } from "../../../config/gallery";

/**
 * "Download all" for a client gallery, built in the browser.
 *
 * A wedding is hundreds of full-size files: too much for a serverless
 * function to hold in memory or send in one response. The browser fetches
 * each original from the public store and writes a stored (uncompressed)
 * zip, the same simple format as api/_lib/zip.ts: JPEGs are already
 * compressed. Every file is held until the zip is saved, so a set of
 * several gigabytes can be more than a browser allows; downloading only the
 * favorites is the way round that.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let bit = 0; bit < 8; bit += 1) {
      c = c & 1 ? 0xed_b8_83_20 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export const crc32 = (bytes: Uint8Array): number => {
  let crc = 0xff_ff_ff_ff;
  for (const byte of bytes) {
    crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xff_ff_ff_ff) >>> 0;
};

/** 1 January 1980, the format's epoch; dates in the zip are not information. */
const DOS_DATE = (0 << 9) | (1 << 5) | 1;

const header = (
  size: number,
  write: (view: DataView) => void
): Uint8Array<ArrayBuffer> => {
  const bytes = new Uint8Array(new ArrayBuffer(size));
  write(new DataView(bytes.buffer));
  return bytes;
};

export interface ZipFile {
  bytes: Uint8Array<ArrayBuffer>;
  name: string;
}

/** The archive's parts, in order, ready for `new Blob(parts)`. */
export const zipParts = (files: ZipFile[]): BlobPart[] => {
  const parts: BlobPart[] = [];
  const central: Uint8Array<ArrayBuffer>[] = [];
  const encoder = new TextEncoder();
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const crc = crc32(file.bytes);
    const size = file.bytes.length;
    const local = header(30, (v) => {
      v.setUint32(0, 0x04_03_4b_50, true);
      v.setUint16(4, 20, true);
      v.setUint16(6, 0x08_00, true); // UTF-8 names
      v.setUint16(12, DOS_DATE, true);
      v.setUint32(14, crc, true);
      v.setUint32(18, size, true);
      v.setUint32(22, size, true);
      v.setUint16(26, name.length, true);
    });
    parts.push(local, name, file.bytes);
    central.push(
      header(46, (v) => {
        v.setUint32(0, 0x02_01_4b_50, true);
        v.setUint16(4, 20, true);
        v.setUint16(6, 20, true);
        v.setUint16(8, 0x08_00, true);
        v.setUint16(14, DOS_DATE, true);
        v.setUint32(16, crc, true);
        v.setUint32(20, size, true);
        v.setUint32(24, size, true);
        v.setUint16(28, name.length, true);
        v.setUint32(42, offset, true);
      }),
      name
    );
    offset += local.length + name.length + size;
  }
  const directorySize = central.reduce((n, part) => n + part.length, 0);
  parts.push(
    ...central,
    header(22, (v) => {
      v.setUint32(0, 0x06_05_4b_50, true);
      v.setUint16(8, files.length, true);
      v.setUint16(10, files.length, true);
      v.setUint32(12, directorySize, true);
      v.setUint32(16, offset, true);
    })
  );
  return parts;
};

/**
 * Fetches each item and saves them as one zip named `title`. Reports
 * progress as files arrive; returns how many could not be fetched.
 */
export const downloadZip = async (
  title: string,
  items: GalleryItem[],
  onProgress: (done: number, total: number) => void
): Promise<number> => {
  const taken = new Set<string>();
  const files: ZipFile[] = [];
  let missed = 0;
  let done = 0;
  // One at a time: a few hundred parallel requests for full-size files would
  // stall the page and gain nothing on one connection.
  for (const item of items) {
    try {
      // biome-ignore lint/performance/noAwaitInLoops: sequential on purpose, see above
      const res = await fetch(item.url);
      if (res.ok) {
        files.push({
          bytes: new Uint8Array(await res.arrayBuffer()),
          name: downloadName(item, taken),
        });
      } else {
        missed += 1;
      }
    } catch {
      missed += 1;
    }
    done += 1;
    onProgress(done, items.length);
  }
  if (files.length > 0) {
    const url = URL.createObjectURL(
      new Blob(zipParts(files), { type: "application/zip" })
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[\\/:*?"<>|]+/g, "-") || "photos"}.zip`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
  return missed;
};
