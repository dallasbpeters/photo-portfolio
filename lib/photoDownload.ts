/**
 * Photos from the library saved to the admin's computer: one as its own file,
 * several as one ZIP.
 *
 * A link's `download` is ignored for a file on another host, and the photos
 * are kept in blob storage, so each is read here and saved from this page.
 * The file is the stored original, not the resized copy the grid shows.
 */

import { zip } from "./zip";

export interface DownloadablePhoto {
  title: string;
  url: string;
}

const NOT_NAME = /[^\w ,.-]+/g;
const EXTENSION = /\.(\w{2,5})$/;
const DEFAULT_EXTENSION = "jpg";
const REVOKE_AFTER_MS = 5000;

const extensionOf = (url: string): string => {
  try {
    const found = new URL(url, "https://local.invalid").pathname.match(
      EXTENSION
    );
    return (found?.[1] ?? DEFAULT_EXTENSION).toLowerCase();
  } catch {
    return DEFAULT_EXTENSION;
  }
};

const baseName = (title: string): string =>
  title.replace(NOT_NAME, "").trim() || "photo";

/**
 * A file name for each photo, in order, no two the same.
 *
 * Two photos often share a title; in a ZIP the second would replace the
 * first, so a repeat gets a number: "Dunes.jpg", "Dunes 2.jpg".
 */
export const photoFileNames = (photos: DownloadablePhoto[]): string[] => {
  const used = new Map<string, number>();
  return photos.map((photo) => {
    const ext = extensionOf(photo.url);
    const base = baseName(photo.title);
    const key = `${base}.${ext}`.toLowerCase();
    const count = (used.get(key) ?? 0) + 1;
    used.set(key, count);
    return count === 1 ? `${base}.${ext}` : `${base} ${count}.${ext}`;
  });
};

const save = (blob: Blob, name: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
};

const read = async (photo: DownloadablePhoto): Promise<Blob> => {
  // A file on a host that does not let this page read it fails in fetch
  // itself, with a message that names nothing. Both failures name the file.
  const res = await fetch(photo.url).catch(() => null);
  if (!res?.ok) {
    throw new Error(`Couldn't download "${photo.title}"`);
  }
  return res.blob();
};

/**
 * Saves the photos: one file for one photo, a ZIP for more.
 * Answers with how many were saved.
 */
export const downloadPhotos = async (
  photos: DownloadablePhoto[],
  archiveName = "photos"
): Promise<number> => {
  if (photos.length === 0) {
    return 0;
  }
  const names = photoFileNames(photos);
  const blobs = await Promise.all(photos.map(read));
  if (photos.length === 1) {
    save(blobs[0], names[0]);
    return 1;
  }
  const files = await Promise.all(
    blobs.map(async (blob, index) => ({
      bytes: new Uint8Array(await blob.arrayBuffer()),
      name: names[index],
    }))
  );
  save(zip(files), `${baseName(archiveName)}.zip`);
  return files.length;
};
