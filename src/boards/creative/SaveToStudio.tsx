import { LayoutTemplate } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { BoardItem } from "../../types";
import { useActiveBrand } from "../brand/ActiveBrand";
import { layersOf } from "./creativeModel";
import {
  saveFrameAsTemplate,
  TEMPLATE_KEY,
  templateIdOf,
} from "./saveTemplate";

/**
 * Save to Studio, in the frame editor's title: the frame saved as a
 * template in the active brand's My Templates (saveTemplate.ts). Saved
 * again, the template is updated.
 */
export function SaveToStudio({
  frame,
  items,
  onChange,
}: {
  frame: BoardItem;
  items: BoardItem[];
  onChange: (next: BoardItem[]) => void;
}) {
  const kitId = useActiveBrand()?.kit?.id ?? null;
  const [busy, setBusy] = useState(false);
  const saved = templateIdOf(frame) !== null;
  const save = async () => {
    if (!kitId) {
      toast.error("Pick a brand first: templates are kept with a brand.");
      return;
    }
    setBusy(true);
    try {
      const id = await saveFrameAsTemplate(
        frame,
        layersOf(frame, items),
        kitId
      );
      onChange(
        items.map((item) =>
          item.id === frame.id
            ? {
                ...item,
                config: { ...(item.config ?? {}), [TEMPLATE_KEY]: id },
              }
            : item
        )
      );
      toast.success(
        saved
          ? "Template updated in the Studio's My Templates"
          : "Saved to the Studio: find it in My Templates"
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save it");
    } finally {
      setBusy(false);
    }
  };
  let label = saved ? "Update template" : "Save to Studio";
  if (busy) {
    label = "Saving…";
  }
  return (
    <button
      className="creative__button"
      disabled={busy}
      onClick={() => void save()}
      title="Save this frame as a template in the Studio's My Templates. Give layers a Template role to fill them from the Studio."
      type="button"
    >
      <LayoutTemplate size={15} />
      {label}
    </button>
  );
}
