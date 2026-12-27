import { list, type ListBlobResultBlob } from "@vercel/blob";
import { RENDERS_FOLDER } from "./trackLinks";

const MINUTE = 60 * 1000;

let kept: { at: number; files: Promise<ListBlobResultBlob[]> } | null = null;

const readAll = async (token: string): Promise<ListBlobResultBlob[]> => {
  const files: ListBlobResultBlob[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ cursor, prefix: RENDERS_FOLDER, token });
    files.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return files;
};

/**
 * Every finished video in the store. A player asks for a video in many small
 * parts, so the list is kept for a minute instead of being read each time.
 */
export const allRenders = (token: string): Promise<ListBlobResultBlob[]> => {
  const now = Date.now();
  if (!kept || now - kept.at > MINUTE) {
    const files = readAll(token);
    kept = { at: now, files };
    files.catch(() => {
      kept = null;
    });
  }
  return kept.files;
};
