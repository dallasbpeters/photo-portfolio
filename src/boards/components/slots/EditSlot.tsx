import { useState } from "react";
import { textStyleCss } from "../../../../config/textStyle";
import type { BoardItem } from "../../../types";
import type { SlotBox } from "./slotBox";

/**
 * A Note node's words, typed where they sit. Double-click to write; click
 * away or press Escape to stop. Committed on leaving, as one change, so the
 * board's history steps over a paragraph rather than every letter.
 */
export function EditSlot({
  box,
  label,
  layer,
  onCommit,
  value,
}: {
  box: SlotBox;
  label: string;
  /**
   * The text layer the slot sets, as drawn: its size and face. Absent in a
   * styled node, where the words take the node's own body type.
   */
  layer?: BoardItem;
  onCommit: (value: string) => void;
  value: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      // A hit area over drawn words; the item itself takes keyboard focus.
      <button
        aria-label={`Double-click to write the ${label}`}
        className="node-slot node-slot--edit"
        onDoubleClick={(e) => {
          e.stopPropagation();
          setDraft(value);
        }}
        style={box}
        tabIndex={-1}
        title={`Double-click to write the ${label}`}
        type="button"
      />
    );
  }
  const css = layer ? textStyleCss(layer) : {};
  const done = (keep: boolean) => {
    if (keep && draft !== value) {
      onCommit(draft);
    }
    setDraft(null);
  };
  return (
    <textarea
      aria-label={label}
      autoFocus
      className="node-slot node-slot--writing"
      onBlur={() => done(true)}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          done(false);
        }
      }}
      // Typing and selecting text must not drag the node.
      onPointerDown={(e) => e.stopPropagation()}
      style={{ ...box, ...css }}
      value={draft}
    />
  );
}
