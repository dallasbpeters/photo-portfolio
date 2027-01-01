import { toast } from "sonner";
import { useActiveBrand } from "../../brand/ActiveBrand";
import type { StudioEditing } from "../ImageToolView";
import type { StudioFrame } from "../StudioPanel";
import type { StudioRecipe } from "../types";
import { CoverMaker } from "./CoverMaker";
import { coverBlob } from "./coverFiles";
import { isSvgCover, type MadeCover } from "./madeCovers";

/** Story covers in the Studio: a kept one goes on the board or in the frame. */
export function CoverStudioTool({
  editing,
  frame,
  onAdd,
}: {
  editing?: StudioEditing;
  frame?: StudioFrame;
  onAdd: (file: File, recipe?: StudioRecipe) => Promise<void> | void;
  selectedImage?: string | null;
}) {
  // Every cover is billed to the studio, so a client's own area has none.
  if (useActiveBrand()?.client) {
    return (
      <p className="studio__blurb">Story covers are made by the studio.</p>
    );
  }
  const where = frame ? "frame" : "board";
  const keep = async (cover: MadeCover) => {
    const blob = await coverBlob(cover);
    const file = isSvgCover(cover)
      ? new File([blob], "story-cover.svg", { type: "image/svg+xml" })
      : new File([blob], "story-cover.png", {
          type: blob.type || "image/png",
        });
    if (editing?.fill) {
      editing.onReplace(file, {
        image: cover.url,
        size: { h: cover.height, w: cover.width },
        tool: "story-covers",
        values: {},
      });
      toast.success("The cover fills the shape");
      return;
    }
    await onAdd(file);
    toast.success(`Cover added to the ${where}`);
  };
  return (
    <CoverMaker
      keepLabel={editing?.fill ? "Fill the shape" : `Add to ${where}`}
      onKeep={keep}
    />
  );
}
