import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

export async function readArticlePdf(file: File) {
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    useSystemFonts: true,
  });
  try {
    const pdf = await task.promise;
    const pages: string[] = [];
    for (let n = 1; n <= pdf.numPages; n += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: Process one page at a time to bound PDF memory use.
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      pages.push(
        content.items
          .flatMap((item) =>
            "str" in item ? [item.str + (item.hasEOL ? "\n" : "")] : []
          )
          .join("")
          .trim()
      );
      page.cleanup();
    }
    const text = pages.filter(Boolean).join("\n\n");
    if (!text) {
      throw new Error(
        "This PDF has no selectable text. Paste the article text or choose a searchable PDF."
      );
    }
    return text;
  } finally {
    await task.destroy();
  }
}
