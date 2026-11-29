import type { BrandKitDoc } from "../../../config/brandKit.js";
import { componentPreviews } from "../../../config/componentPreview.js";
import type { IconLookup } from "../../../config/componentSourceParts.js";
import type { ConceptStyle } from "../../../config/conceptStyle.js";
import { planContrastFixes } from "../../lib/contrastFix";
import { type A11yResult, scanComponents } from "./componentA11yScan";

/**
 * Scan, fix, scan again: the kit editor's Fix. One round is not always
 * enough, because some colors are drawn from others — a table's text mixed
 * from its ground — so lightening the ground lightens the text too. Each
 * round measures what the last one did, until the components pass or
 * nothing more can be fixed.
 */

const MAX_ROUNDS = 4;

/** The styles' fixable contrast failures, fixed once. Null when none were. */
const fixRound = (
  styles: ConceptStyle[],
  results: A11yResult[],
  ids: ReadonlySet<string>,
  palette: BrandKitDoc["palette"]
): ConceptStyle[] | null => {
  let changed = false;
  const next = styles.map((style) => {
    const result = results.find((r) => r.id === style.id);
    if (!(result && ids.has(style.id))) {
      return style;
    }
    const plan = planContrastFixes(
      style.look,
      result.violations.flatMap((v) => v.contrast),
      palette
    );
    if (plan.fixes.length === 0) {
      return style;
    }
    changed = true;
    return { ...style, look: plan.look };
  });
  return changed ? next : null;
};

export const scanStyles = (
  styles: ConceptStyle[],
  brand: BrandKitDoc,
  icons: IconLookup,
  onProgress?: (done: number) => void
) =>
  scanComponents(
    componentPreviews(styles, { ...brand, componentStyles: styles }, icons),
    onProgress
  );

/**
 * The styles with `ids` fixed as far as they can be, and the scan of the
 * result. `results` is the scan the fix starts from.
 */
export const fixStyles = (
  styles: ConceptStyle[],
  results: A11yResult[],
  ids: readonly string[],
  brand: BrandKitDoc,
  icons: IconLookup,
  onRound?: (round: number) => void
): Promise<{ results: A11yResult[]; styles: ConceptStyle[] }> => {
  const wanted = new Set(ids);
  // Each round measures the one before it, so the rounds run one after
  // another: a recursion rather than a loop.
  const fixFrom = async (
    round: number,
    current: ConceptStyle[],
    scanned: A11yResult[]
  ): Promise<{ results: A11yResult[]; styles: ConceptStyle[] }> => {
    if (round > MAX_ROUNDS) {
      return { results: scanned, styles: current };
    }
    const next = fixRound(current, scanned, wanted, brand.palette);
    if (!next) {
      return { results: scanned, styles: current };
    }
    onRound?.(round);
    const rescanned = await scanStyles(next, brand, icons);
    return fixFrom(round + 1, next, rescanned);
  };
  return fixFrom(1, styles, results);
};
