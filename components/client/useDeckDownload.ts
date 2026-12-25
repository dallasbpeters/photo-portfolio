import { useState } from "react";
import { toast } from "sonner";
import { saveBlob } from "../../boards/studio/render";
import type { Board } from "../../types";

const NOT_FILE = /[^\w.-]+/g;

/** Makes a deck's PowerPoint or PDF file, and says how far it is. */
export const useDeckDownload = () => {
  const [progress, setProgress] = useState<string | null>(null);

  const download = async (
    name: string,
    kind: "pdf" | "pptx",
    load: () => Promise<Board>
  ) => {
    setProgress("Opening…");
    const step = (done: number, total: number) =>
      setProgress(`Slide ${Math.min(done + 1, total)} of ${total}`);
    try {
      const items = (await load()).items ?? [];
      let file: Blob | null = null;
      if (kind === "pptx") {
        const { deckPptx } = await import("../../boards/io/deckPptx");
        file = await deckPptx(name, items, step);
      } else {
        const [{ guidePdf }, { deckFrames }] = await Promise.all([
          import("../brandGuide/guidePages"),
          import("../../boards/present/deckSlides"),
        ]);
        const frames = deckFrames(items).map((frame) => ({ frame, items }));
        file = frames.length > 0 ? await guidePdf(frames, step) : null;
      }
      if (!file) {
        throw new Error("This deck has no slides: its board has no frames.");
      }
      saveBlob(file, `${name.replace(NOT_FILE, "-")}.${kind}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not make the file");
    } finally {
      setProgress(null);
    }
  };

  return { download, progress };
};
