import sharp from "sharp";

/**
 * A board picture made ready for Claude to look at (the agent's analyze_image).
 *
 * Claude reads JPEG, PNG, GIF and WebP up to 5 MB. A board holds more than
 * that: SVG drawings, AVIF, very large photographs. Handing Claude the
 * address of one of those failed the whole reply with "The file format is
 * invalid or unsupported", so every picture is fetched here and redrawn as a
 * JPEG no wider or taller than Claude looks at anyway.
 */

/** Claude scales anything larger down to about this on its long side. */
const LONG_SIDE = 1568;
/** The most fetched for one picture: a big photo, not a whole disk. */
const MAX_BYTES = 40 * 1024 * 1024;
const TIMEOUT_MS = 20_000;
/** Pictures already made ready, by address: each step resends them all. */
const CACHE_SIZE = 24;
const ready = new Map<string, Promise<string | null>>();

const HTTPS = /^https:\/\//i;

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const prepare = async (url: string, fetcher: Fetch): Promise<string | null> => {
  const res = await fetcher(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    return null;
  }
  const declared = Number(res.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES) {
    return null;
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length === 0 || bytes.length > MAX_BYTES) {
    return null;
  }
  const jpeg = await sharp(bytes, { animated: false, limitInputPixels: 2e8 })
    .rotate()
    .resize(LONG_SIDE, LONG_SIDE, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 85 })
    .toBuffer();
  return jpeg.toString("base64");
};

/**
 * The picture at an https address as base64 JPEG, or null when it cannot be
 * fetched or read. Never throws: a picture that cannot be shown leaves the
 * tool's words, and the reply goes on.
 */
export const pictureForClaude = (
  url: string,
  fetcher: Fetch = fetch
): Promise<string | null> => {
  if (!HTTPS.test(url)) {
    return Promise.resolve(null);
  }
  const known = ready.get(url);
  if (known) {
    return known;
  }
  const made = prepare(url, fetcher)
    .catch(() => null)
    .then((data) => {
      // Only a picture that worked is kept; a failure is tried again.
      if (data === null) {
        ready.delete(url);
      }
      return data;
    });
  ready.set(url, made);
  if (ready.size > CACHE_SIZE) {
    const oldest = ready.keys().next().value;
    if (oldest !== undefined) {
      ready.delete(oldest);
    }
  }
  return made;
};
