import { Button } from "@/components/ui/button";
import type { BoardItem } from "../../types";
import { openStudio, openStudioOnFrame } from "./studioEvents";
import { recipeOf } from "./types";

/**
 * On the toolbar of anything a Studio tool made, opens the Studio on the
 * settings it was made with. A frame from a layout is rebuilt; a picture
 * from an image tool (gridboxes, patterns, a shader…) is remade in place,
 * where it is, at its size.
 */
export function FrameStudioButton({ item }: { item: BoardItem }) {
  const recipe = recipeOf(item.config);
  if (!recipe) {
    return null;
  }
  const isFrame = item.kind === "frame";
  return (
    <Button
      onClick={() =>
        isFrame ? openStudioOnFrame(item.id) : openStudio(recipe.tool, item.id)
      }
      size="xs"
      title={
        isFrame
          ? "Open it in the Studio with the settings it was made with. Update the frame rebuilds its layers; edits made to the layers by hand are replaced."
          : "Open it in the Studio with the settings it was made with. Update puts the new picture in its place."
      }
      variant="ghost"
    >
      Edit in Studio
    </Button>
  );
}
