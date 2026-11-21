import type { RichText } from "./proposal.js";
import type {
  ReviewDoc,
  ReviewPin,
  ReviewRecommendation,
  ReviewScreen,
  ReviewSection,
} from "./review.js";

/**
 * Find and replace across the words a review is written in: the opening,
 * the findings, the closing, every section and its recommendations, and
 * every screen's title, note and pins.
 *
 * Left alone: the brief (the client's words), concepts, the brand merge and
 * anything that is not prose (ids, addresses, styles).
 *
 * Whatever holds no match keeps its reference, so the editor's autosave,
 * which compares references, sees a change only where one was made.
 */

const REGEX_SPECIALS = /[.*+?^${}()|[\]\\]/g;

type Swap = (text: string) => string;

const mapKeep = <T>(list: T[], change: (item: T) => T): T[] => {
  let changed = false;
  const next = list.map((item) => {
    const out = change(item);
    changed ||= out !== item;
    return out;
  });
  return changed ? next : list;
};

const keep = <T extends object>(item: T, patch: Partial<T>): T =>
  (Object.keys(patch) as (keyof T)[]).every((key) => patch[key] === item[key])
    ? item
    : { ...item, ...patch };

/** A TipTap node: its own text, then whatever it holds. */
const swapNode = (node: unknown, swap: Swap): unknown => {
  if (!node || typeof node !== "object") {
    return node;
  }
  const from = node as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  if (from.type === "text" && typeof from.text === "string") {
    patch.text = swap(from.text);
  }
  if (Array.isArray(from.content)) {
    patch.content = mapKeep(from.content, (child) => swapNode(child, swap));
  }
  return keep(from, patch);
};

const swapRich = (value: RichText, swap: Swap): RichText =>
  typeof value === "string" ? swap(value) : (swapNode(value, swap) as RichText);

const swapPin = (pin: ReviewPin, swap: Swap): ReviewPin =>
  keep(pin, { body: swapRich(pin.body, swap), title: swap(pin.title) });

const swapScreen = (screen: ReviewScreen, swap: Swap): ReviewScreen =>
  keep(screen, {
    note: swapRich(screen.note, swap),
    pins: mapKeep(screen.pins, (pin) => swapPin(pin, swap)),
    title: swap(screen.title),
  });

const swapRecommendation = (
  item: ReviewRecommendation,
  swap: Swap
): ReviewRecommendation =>
  keep(item, { body: swapRich(item.body, swap), title: swap(item.title) });

const swapSection = (section: ReviewSection, swap: Swap): ReviewSection =>
  keep(section, {
    body: swapRich(section.body, swap),
    title: swap(section.title),
    ...(section.recommendations
      ? {
          recommendations: mapKeep(section.recommendations, (item) =>
            swapRecommendation(item, swap)
          ),
        }
      : {}),
  });

/**
 * The audit's own paragraphs, kept as JSON so Redo audit can find them in
 * the findings. They change with the findings, or Redo would miss them.
 */
const swapAuditSummary = (json: string, swap: Swap): string => {
  try {
    const nodes: unknown = JSON.parse(json);
    if (!Array.isArray(nodes)) {
      return json;
    }
    const next = mapKeep(nodes, (node) => swapNode(node, swap));
    return next === nodes ? json : JSON.stringify(next);
  } catch {
    return json;
  }
};

export interface ReviewReplaceResult {
  /** How many times the text was found. */
  count: number;
  /** The review with each one replaced; the same object when none were. */
  doc: ReviewDoc;
}

export const replaceInReview = (
  doc: ReviewDoc,
  find: string,
  replacement: string,
  matchCase = false
): ReviewReplaceResult => {
  if (!find) {
    return { count: 0, doc };
  }
  const pattern = new RegExp(
    find.replace(REGEX_SPECIALS, "\\$&"),
    matchCase ? "g" : "gi"
  );
  let count = 0;
  const swap: Swap = (text) =>
    text.replace(pattern, () => {
      count += 1;
      return replacement;
    });
  const next = keep(doc, {
    closing: swapRich(doc.closing, swap),
    intro: swapRich(doc.intro, swap),
    screens: mapKeep(doc.screens, (screen) => swapScreen(screen, swap)),
    sections: mapKeep(doc.sections, (section) => swapSection(section, swap)),
    summary: swapRich(doc.summary, swap),
  });
  // Not counted: these are the findings' paragraphs a second time.
  const found = count;
  const withAudit =
    doc.auditSummary === undefined
      ? next
      : keep(next, {
          auditSummary: swapAuditSummary(doc.auditSummary, swap),
        });
  return { count: found, doc: withAudit };
};
