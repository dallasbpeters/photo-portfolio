import type { BrandCopy } from "./brandCopy";
import type { Layout } from "./layoutTool";

/**
 * The button a layout shows when none is typed. Only a layout made with one
 * has one; with a brand, it says the brand's own call to action, or the
 * layout's where any business could use it (an event's RSVP), or Learn
 * more: never another business's words ("Shop the drop").
 */

/** Buttons any business can use: a layout keeps its own. */
const GENERIC_CTA = new Set([
  "Admit one",
  "Apply now",
  "Learn more",
  "RSVP",
  "Swipe",
]);

/** The button a layout shows when none is typed; "" for a layout with none. */
export const buttonFor = (
  layout: Layout | undefined,
  brand: BrandCopy | null
) => {
  const sample = String(layout?.words.cta ?? "").trim();
  if (!sample) {
    return "";
  }
  if (!brand) {
    return sample;
  }
  const own = layout?.brand?.(brand);
  // The brand's own words; else the layout's if any business could use
  // them (an event's RSVP), else Learn more: never another business's.
  const mapped = own && "cta" in own ? own.cta?.trim() : null;
  return (
    mapped ||
    brand.cta?.trim() ||
    (GENERIC_CTA.has(sample) ? sample : "Learn more")
  );
};
