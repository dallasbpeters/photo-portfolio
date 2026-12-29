import type { PrintFile } from "../../../config/printers";
import { trimRect } from "../../../config/printTrim";

/**
 * A page of a print file (the first unless asked) as a picture, cut to the trim: what the printed
 * piece looks like, without its bleed and crop marks. The PDF is drawn in
 * the browser by pdf.js, loaded only when a print page needs it.
 */

/** Pixels across the picture's longer side: enough for a sharp mockup. */
const LONG_SIDE = 1600;

const pictures = new Map<string, Promise<Blob>>();

const loadPdfJs = async () => {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url
    ).toString();
  }
  return pdfjs;
};

const draw = async (file: PrintFile, pageNumber: number): Promise<Blob> => {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({ url: file.url });
  const pdf = await task.promise;
  try {
    const page = await pdf.getPage(Math.min(pageNumber, pdf.numPages));
    const full = page.getViewport({ scale: 1 });
    const trim = trimRect(full, file);
    const scale = LONG_SIDE / Math.max(trim.width, trim.height);
    const viewport = page.getViewport({
      offsetX: -trim.left * scale,
      offsetY: -trim.top * scale,
      scale,
    });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(trim.width * scale);
    canvas.height = Math.round(trim.height * scale);
    await page.render({ canvas, viewport }).promise;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    if (!blob) {
      throw new Error("The print file could not be drawn.");
    }
    return blob;
  } finally {
    void task.destroy();
  }
};

/** The file's picture, drawn once per version of the file. */
export const printPictureOf = (file: PrintFile, page = 1): Promise<Blob> => {
  const key = `${file.url}|${file.updatedAt}|${page}`;
  const known = pictures.get(key);
  if (known) {
    return known;
  }
  const made = draw(file, page);
  pictures.set(key, made);
  made.catch(() => pictures.delete(key));
  return made;
};
