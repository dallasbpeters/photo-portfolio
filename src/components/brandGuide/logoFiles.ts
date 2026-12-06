/**
 * A brand guide logo saved to the reader's computer, as its own file or as
 * a PNG drawn from it.
 *
 * A link's `download` is ignored for a file on another host (the logos are
 * kept in blob storage), so the browser opened it in a new tab instead. The
 * file is read here and saved from this page, which always downloads.
 */

/** How wide a PNG is drawn: sharp at any size a slide or document needs. */
const PNG_WIDTH = 2000;

const NOT_NAME = /[^\w ,.-]+/g;
const EXTENSION = /\.(\w+)$/;

const fileName = (label: string, ext: string) =>
  `${(label || "logo").replace(NOT_NAME, "").trim() || "logo"}.${ext}`;

const save = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

const extOf = (url: string) =>
  (
    new URL(url, location.href).pathname.match(EXTENSION)?.[1] ?? "svg"
  ).toLowerCase();

/** The logo's own file (SVG, or whatever it was uploaded as). */
export const downloadFile = async (label: string, url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error("Couldn't download the logo");
  }
  save(await res.blob(), fileName(label, extOf(url)));
};

/** The logo drawn as a PNG, PNG_WIDTH wide, on a clear ground. */
export const downloadPng = async (label: string, url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error("Couldn't download the logo");
  }
  const local = URL.createObjectURL(await res.blob());
  try {
    const img = new Image();
    img.src = local;
    await img.decode();
    const w = img.naturalWidth || 1000;
    const h = img.naturalHeight || 300;
    const canvas = document.createElement("canvas");
    canvas.width = PNG_WIDTH;
    canvas.height = Math.max(1, Math.round((PNG_WIDTH * h) / w));
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Couldn't draw the logo");
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const png = await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, "image/png")
    );
    if (!png) {
      throw new Error("Couldn't draw the logo");
    }
    save(png, fileName(label, "png"));
  } finally {
    URL.revokeObjectURL(local);
  }
};
