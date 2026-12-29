import { useState } from "react";
import { toast } from "sonner";
import { aiApi, portfolioService } from "../services/portfolioService";
import { BRUSH_DEFAULT, type EraseStroke, maskBlob } from "./erase";

/**
 * The magic eraser's state: the marks, the brush, and the picture the editor
 * grades. Each erase gives a new picture, and the old one is kept so it can
 * be undone. The grade and the crop stay as they are across an erase.
 */
export const useMagicEraser = (imageUrl: string) => {
  const [source, setSource] = useState(imageUrl);
  const [earlier, setEarlier] = useState<string[]>([]);
  const [strokes, setStrokes] = useState<EraseStroke[]>([]);
  const [brush, setBrush] = useState(BRUSH_DEFAULT);
  const [isErasing, setIsErasing] = useState(false);

  /** `size` is the picture's own size, which the mask must match. */
  const erase = async (size: { height: number; width: number }) => {
    if (strokes.length === 0 || isErasing || size.width === 0) {
      return;
    }
    setIsErasing(true);
    const toastId = toast.loading("Erasing…");
    try {
      const mask = await maskBlob(strokes, size.width, size.height);
      const { url: maskUrl } = await portfolioService.uploadImageFile(
        new File([mask], "erase-mask.png", { type: "image/png" }),
        undefined,
        "boards/uploads"
      );
      const { url } = await aiApi.erase(source, maskUrl);
      setEarlier((was) => [...was, source]);
      setSource(url);
      setStrokes([]);
      toast.success("Erased", { id: toastId });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not erase that",
        { id: toastId }
      );
    } finally {
      setIsErasing(false);
    }
  };

  const undo = () => {
    const last = earlier.at(-1);
    if (last) {
      setSource(last);
      setEarlier((was) => was.slice(0, -1));
    }
  };

  /** Back to the picture the editor opened on. */
  const reset = () => {
    setSource(imageUrl);
    setEarlier([]);
    setStrokes([]);
  };

  return {
    addStroke: (stroke: EraseStroke) => setStrokes((was) => [...was, stroke]),
    brush,
    canUndo: earlier.length > 0,
    clear: () => setStrokes([]),
    erase,
    hasErased: source !== imageUrl,
    isErasing,
    reset,
    setBrush,
    source,
    strokes,
    undo,
  };
};
