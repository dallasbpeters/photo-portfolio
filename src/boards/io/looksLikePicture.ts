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

/** How long a pasted link has to prove it is a picture. */
const PICTURE_CHECK_MS = 8000;

/**
 * Whether an address loads as a picture: one that plainly is one passes at
 * once; any other is loaded, and only a picture with a size passes. A web
 * page (a Linear issue, a Google Doc) fails, so pasting its link no longer
 * puts a broken picture on the board.
 */
export const isPictureAt = (url: string): Promise<boolean> => {
  if (looksLikePicture(url)) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(false), PICTURE_CHECK_MS);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img.naturalWidth > 0 && img.naturalHeight > 0);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };
    img.src = url;
  });
};
