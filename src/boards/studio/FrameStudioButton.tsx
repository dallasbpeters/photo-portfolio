import { Button } from "@/components/ui/button";
import type { BoardItem } from "../../types";
import { openStudioOnFrame } from "./studioEvents";
import { recipeOf } from "./types";

/**
 * On a frame's toolbar, when a Studio layout made it: opens the Studio on
 * the settings it was made with, to change them and rebuild the frame.
 */
export function FrameStudioButton({ item }: { item: BoardItem }) {
  if (item.kind !== "frame" || !recipeOf(item.config)) {
    return null;
  }
  return (
    <Button
      onClick={() => openStudioOnFrame(item.id)}
      size="xs"
      title="Open it in the Studio with the settings it was made with. Update the frame rebuilds its layers; edits made to the layers by hand are replaced."
      variant="ghost"
    >
      Edit in Studio
    </Button>
  );
}
