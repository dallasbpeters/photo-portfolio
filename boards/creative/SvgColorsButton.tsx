import { Pipette } from "lucide-react";
import { useRef, useState } from "react";
import type { BoardItem } from "../../types";
import { isSvgUrl } from "../io/svgRaster";
import { currentImageUrl } from "../itemOutput";
import { SvgColors } from "../panels/SvgColors";
import { tintOf } from "./imageAnchor";

/**
 * "Colors" for a picture layer that's an SVG: the colors it's drawn in,
 * changed here in the frame editor (panels/SvgColors.tsx does the work).
 * Answers "should I exist" itself, so the bar gains no branch.
 *
 * The panel is placed on the window, under the button: the bar scrolls
 * sideways and would clip anything hung inside it.
 */
export function SvgColorsButton({
  item,
  onPatch,
}: {
  item: BoardItem;
  onPatch: (patch: Partial<BoardItem>) => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const url = currentImageUrl(item);
  if (!(url && isSvgUrl(url))) {
    return null;
  }
  const toggle = () => {
    const box = button.current?.getBoundingClientRect();
    setAt((was) =>
      was || !box ? null : { left: box.left, top: box.bottom + 6 }
    );
  };
  return (
    <>
      <button
        aria-expanded={at !== null}
        className="creative__icon creative__icon--label"
        onClick={toggle}
        ref={button}
        title="Change the colors this SVG is drawn in"
        type="button"
      >
        <Pipette size={15} /> Colors
      </button>
      {at ? (
        <div className="creative__popover" style={at}>
          <SvgColors
            itemId={item.id}
            onClose={() => setAt(null)}
            onTint={(tint) =>
              onPatch({ config: { ...(item.config ?? {}), tint } })
            }
            tint={tintOf(item)}
            url={url}
          />
        </div>
      ) : null}
    </>
  );
}
