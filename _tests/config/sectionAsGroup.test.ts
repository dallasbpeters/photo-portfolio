import { expect, it } from "vitest";
import { cleanSlot, everyElement } from "../../config/conceptSlots.js";
import { cleanElement } from "../../config/reviewConcept.js";
import {
  SLOTTABLE_DESIGNS,
  sectionAsGroup,
} from "../../config/sectionAsGroup.js";
import { SECTION_DESIGNS } from "../../config/sectionDesigns.js";

type Placed = Exclude<(typeof SECTION_DESIGNS)[number]["id"], "blank">;

/**
 * A section design as one group, for a Stage card's slot: its heading and
 * words, then its parts, every part kept through a save of the slot.
 */
it.each(SLOTTABLE_DESIGNS.map((d) => [d.label, d.id]))(
  "%s goes into a card's slot whole",
  (_label, id) => {
    const parts = sectionAsGroup(id as Placed);
    const before = everyElement(parts).length;
    const saved = cleanSlot({ elements: parts }, -1, cleanElement);
    expect(everyElement(saved.elements).length).toBe(before);
    expect(before).toBeGreaterThan(1);
  }
);

it("offers nearly every design for a card's slot", () => {
  // All but the few too deep to fit, which would lose their inner parts.
  expect(SLOTTABLE_DESIGNS.length).toBeGreaterThanOrEqual(
    SECTION_DESIGNS.length - 4
  );
});
