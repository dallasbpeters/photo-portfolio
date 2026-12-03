import { useEffect, useRef } from "react";
import { toast } from "sonner";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { useKitCanvasComponents } from "../../components/admin/ReviewCanvasComponents";
import {
  openComponentEditor,
  useComponentScreenOpen,
} from "../components/componentEditorEvents";
import type { BrandComponent } from "../components/model";
import { rememberComponents } from "../components/store";

/**
 * Edit component for a brand kit component placed on the page (the clouds,
 * a logo): its own screen opens over the builder, as a double-click on a
 * copy on the board opens it. Done saves it to the brand, and the page's
 * copies follow (liveComponents.ts) once the brand's list loads again.
 */
export const useKitComponentEdit = (
  kitId: string | null | undefined,
  components: BrandComponent[]
) => {
  const { mutate } = useKitCanvasComponents(kitId);
  const open = useComponentScreenOpen();
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current && !open) {
      void mutate();
    }
    wasOpen.current = open;
  }, [mutate, open]);
  /** Opens a layer's kit component; false when the layer has none. */
  return (layer: ReviewConceptElement | undefined): boolean => {
    const id = layer?.canvasComponent?.id;
    if (!id) {
      return false;
    }
    const live = components.find((c) => c.id === id);
    if (live) {
      rememberComponents([live]);
      openComponentEditor({ componentId: id });
    } else {
      toast.error(
        "This component isn't in the page's brand any more, so it can't be edited here."
      );
    }
    return true;
  };
};
