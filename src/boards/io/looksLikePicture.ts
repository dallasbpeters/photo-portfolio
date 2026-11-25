/**
 * Whether an address is plainly a picture: a file this site stored, a data
 * or blob address, or one whose path ends in a picture's extension. Any web
 * address pasted on a board becomes a picture item (plenty of image
 * addresses have no extension), so this is for choosing among them, not for
 * refusing one: a board's cover is the first that passes.
 */

const PICTURE_PATH = /\.(avif|gif|jpe?g|png|svg|webp)$/i;
const STORED_HOST = /(^|\.)blob\.vercel-storage\.com$/i;

export const looksLikePicture = (url: string | null | undefined): boolean => {
  if (!url) {
    return false;
  }
  if (url.startsWith("data:image/") || url.startsWith("blob:")) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return (
      STORED_HOST.test(parsed.hostname) || PICTURE_PATH.test(parsed.pathname)
    );
  } catch {
    return false;
  }
};
