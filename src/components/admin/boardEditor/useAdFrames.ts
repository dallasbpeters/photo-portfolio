import { toast } from "sonner";
import { AD_SIZES, type AdSize, sizeTitle } from "../../../../config/adLayout";
import {
  printAdSize,
  printLabel,
  printSpecOf,
} from "../../../../config/printSize";
import {
  copyFrameAtSizes,
  duplicateFrame as duplicated,
  resetFrameScale,
  resizeFrame,
} from "../../../boards/io/adFrames";
import type { FitMode } from "../../../boards/panels/AdSizesPanel";
import type { BoardItem } from "../../../types";

/**
 * The editor side of ad sizes: picks the sizes, applies the layout from
 * boards/io/adFrames.ts in one change (so one undo), and says what happened.
 */
export const useAdFrames = (
  items: BoardItem[],
  change: (next: BoardItem[]) => void
) => {
  const fitFrame = (frameId: string, sizeIds: string[], mode: FitMode) => {
    // Fixed ad sizes by id, and print sizes typed in inches (config/printSize.ts).
    const sizes = sizeIds
      .map((id) => AD_SIZES.find((size) => size.id === id) ?? printAdSize(id))
      .filter((size): size is AdSize => size !== null);
    const [first] = sizes;
    if (!first) {
      return;
    }
    if (mode === "resize") {
      const next = resizeFrame(items, frameId, first);
      if (next) {
        change(next);
        const print = printSpecOf(sizeTitle(first));
        toast.success(
          first.group === "Print" && print
            ? `Resized to ${printLabel(print)} (${first.w}×${first.h} px)`
            : `Resized to ${first.w}×${first.h}`
        );
      }
      return;
    }
    const out = copyFrameAtSizes(items, frameId, sizes);
    if (out) {
      change([...items, ...out.added]);
      toast.success(
        sizes.length === 1 ? "Made a copy" : `Made ${sizes.length} copies`
      );
    }
  };
  const duplicateFrame = (frameId: string) => {
    const out = duplicated(items, frameId);
    if (out) {
      change([...items, ...out.added]);
      toast.success("Frame duplicated");
    }
  };
  const resetScale = (frameId: string) => {
    const next = resetFrameScale(items, frameId);
    if (next) {
      change(next);
      toast.success("Scale reset: prints the same, sized like its siblings");
    }
  };
  return { duplicateFrame, fitFrame, resetScale };
};
