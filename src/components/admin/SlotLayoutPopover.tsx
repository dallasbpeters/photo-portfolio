import { Popover } from "@base-ui/react/popover";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import {
  type ConceptSlot,
  type ConceptSlotLayout,
  SLOT_DEFAULTS,
} from "../../../config/conceptSlots.js";
import "../../boards/pages/FramerFontField.css";
// The review editor's field rules first: the builder's refine them.
import "./ReviewConceptsEditor.css";
import "../../boards/pages/PageFields.css";

/**
 * A slot's layout behind one button: its summary ("Grid · 3 columns · gap
 * 24") in the panel, every setting in a popover beside it. Open in the
 * panel, the settings pushed the slot's own components out of sight. The
 * same button and popover the font fields use (FramerFontField.tsx).
 */

const NAMES: Record<ConceptSlotLayout, string> = {
  column: "Column",
  grid: "Grid",
  row: "Row",
};

export const slotLayoutSummary = (
  layout: ConceptSlotLayout,
  slot: ConceptSlot
): string => {
  const parts = [NAMES[layout]];
  if (layout === "grid") {
    parts.push(
      slot.columnMin
        ? `${slot.columnMin}px columns`
        : `${slot.columns ?? SLOT_DEFAULTS.columns} columns`
    );
  }
  parts.push(`gap ${slot.gap ?? SLOT_DEFAULTS.gap}`);
  return parts.join(" · ");
};

export function SlotLayoutPopover({
  children,
  label,
  summary,
}: {
  children: ReactNode;
  label: string;
  summary: string;
}) {
  return (
    <div className="page-builder__field font-popover__row">
      <span>Layout</span>
      <Popover.Root>
        <Popover.Trigger
          aria-label={`${label} layout: ${summary}`}
          className="font-popover__trigger"
          title={summary}
        >
          <span>{summary}</span>
          <ChevronDown aria-hidden size={12} />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            align="end"
            className="font-popover__positioner"
            side="left"
            sideOffset={8}
          >
            <Popover.Popup
              aria-label={`${label} layout`}
              className="font-popover"
            >
              <Popover.Title className="font-popover__title">
                {label} layout
              </Popover.Title>
              {children}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
