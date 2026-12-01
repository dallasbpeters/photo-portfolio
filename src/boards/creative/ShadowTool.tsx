import { HugeiconsIcon } from "@hugeicons/react";
import ShadowIcon from "@hugeicons-pro/core-stroke-standard/Copy02Icon";
import { useState } from "react";
import type { BoardItem } from "../../types";
import { layerShadow, takesShadow } from "./layerShadow";
import { ShadowPanel } from "./ShadowPanel";

/**
 * "Shadow" for the selected object, opening the Shadow panel. Two looks: a
 * chip in the board's bottom strip (every object, nodes and browser windows
 * included, which have no tool bar of their own), and a labelled button on a
 * layer's bar in the frame editor.
 */
export function ShadowTool({
  item,
  onPatch,
  variant,
}: {
  item: BoardItem | null;
  onPatch: (patch: Partial<BoardItem>) => void;
  variant: "board" | "layer";
}) {
  const [openFor, setOpenFor] = useState<string | null>(null);
  if (!(item && takesShadow(item))) {
    return null;
  }
  const open = openFor === item.id;
  const on = layerShadow(item) !== null;
  return (
    <>
      <button
        aria-expanded={open}
        aria-pressed={on}
        className={
          variant === "board"
            ? "shadow-tool"
            : "creative__icon creative__icon--label"
        }
        onClick={() => setOpenFor(open ? null : item.id)}
        title="Shadow: presets, offset, blur, spread, color and opacity"
        type="button"
      >
        <HugeiconsIcon
          aria-hidden
          icon={ShadowIcon}
          size={variant === "board" ? 12 : 15}
        />
        Shadow
      </button>
      {open ? (
        <ShadowPanel
          item={item}
          onClose={() => setOpenFor(null)}
          onPatch={onPatch}
        />
      ) : null}
    </>
  );
}
