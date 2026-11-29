import { persistSvgText } from "./persistGenerated.js";

/**
 * An SVG edit as it reaches the board (api/boards/[id]/svg.ts).
 *
 * The editor uploads the file to the blob store itself and sends only its
 * address, so a drawing of any size can be saved: a request body is capped
 * at a few MB before a handler runs. A small SVG sent inline (the Affinity
 * bridge, an older client) is still accepted and stored here.
 */

/** The opening `<svg>` tag, checked in the first 512 characters. */
const SVG_TAG = /<svg[\s>]/i;

const NOT_SVG = "The edit is not an SVG — did it save as something else?";

/** The edited file, stored, with its text to read the size from. */
export interface StoredEdit {
  svg: string;
  url: string;
}

/** Only our own blob store: the board must never point at someone else's file. */
const PUBLIC_BLOB_HOST = /^[a-z0-9]+\.public\.blob\.vercel-storage\.com$/;

export const isOurBlob = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && PUBLIC_BLOB_HOST.test(url.host);
  } catch {
    return false;
  }
};

/** The stored edit, or why it was refused. */
export const readEdit = async (body: {
  svg?: unknown;
  url?: unknown;
}): Promise<StoredEdit | string> => {
  if (typeof body.url === "string" && body.url) {
    if (!isOurBlob(body.url)) {
      return "The edit must be stored in the board's own file store";
    }
    const res = await fetch(body.url);
    if (!res.ok) {
      return "The edited SVG could not be read back";
    }
    const svg = (await res.text()).trim();
    return SVG_TAG.test(svg.slice(0, 512)) ? { svg, url: body.url } : NOT_SVG;
  }
  const svg = typeof body.svg === "string" ? body.svg.trim() : "";
  if (!(svg && SVG_TAG.test(svg.slice(0, 512)))) {
    return NOT_SVG;
  }
  return { svg, url: await persistSvgText(svg, "boards/svg") };
};
