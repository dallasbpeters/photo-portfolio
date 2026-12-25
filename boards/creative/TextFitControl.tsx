import { Lock, Shrink, UnfoldVertical } from "lucide-react";
import type { ReactNode } from "react";
import type { BoardItem } from "../../types";
import { type TextFit, textFitOf } from "./textFit";

const CHOICES: { icon: ReactNode; title: string; value: TextFit }[] = [
  {
    icon: <Lock size={14} />,
    title: "Fixed size: the box stays the size you drew it",
    value: "fixed",
  },
  {
    icon: <UnfoldVertical size={15} />,
    title:
      "Auto height: keep the width; the box grows and shrinks to the lines",
    value: "height",
  },
  {
    icon: <Shrink size={14} />,
    title: "Hug the text: the box fits the words both ways",
    value: "both",
  },
];

/** How a text box is sized: as drawn, or fitted to its words (textFit.ts). */
export function TextFitControl({
  item,
  onPatch,
}: {
  item: BoardItem;
  onPatch: (patch: Partial<BoardItem>) => void;
}) {
  const fit = textFitOf(item);
  return (
    <span className="creative__field">
      <span className="creative-fit">
        {CHOICES.map((c) => (
          <button
            aria-label={c.title}
            aria-pressed={fit === c.value}
            className="creative-fit__option"
            key={c.value}
            onClick={() =>
              onPatch({
                config: {
                  ...(item.config ?? {}),
                  autosize: c.value === "fixed" ? null : c.value,
                },
              })
            }
            title={c.title}
            type="button"
          >
            {c.icon}
          </button>
        ))}
      </span>
    </span>
  );
}
