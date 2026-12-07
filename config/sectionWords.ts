import type { ConceptSlot } from "./conceptSlots.js";
import { SLOT_NAMES } from "./conceptSlots.js";
import type { ReviewConceptElement } from "./reviewConcept.js";

/**
 * The words in a section (or a Story chapter): its eyebrow, heading, body
 * and link, then every component's text and placeholder in its slot, in one
 * fixed order. Claude rewrites the list for the page (api/_lib/
 * sectionWriter.ts) and the answer goes back in the same order, so the
 * section's layout and components are never touched, only their words.
 */

export interface SectionWords {
  body: string;
  eyebrow?: string;
  heading: string;
  href?: string;
  linkLabel?: string;
  slot?: ConceptSlot;
}

/** One piece of words, and what it is for, as Claude is shown it. */
export interface WordSlot {
  role: string;
  text: string;
}

export const MAX_WORD_SLOTS = 80;
const SPACES = /\s+/g;

/** Each element's words, then its slots' and its group's, depth first. */
const walk = (
  elements: ReviewConceptElement[],
  visit: (element: ReviewConceptElement) => ReviewConceptElement
): ReviewConceptElement[] =>
  elements.map((element) => {
    const own = visit(element);
    const slots = own.slots
      ? Object.fromEntries(
          SLOT_NAMES.filter((name) => own.slots?.[name]).map((name) => {
            const slot = own.slots?.[name] as ConceptSlot;
            return [name, { ...slot, elements: walk(slot.elements, visit) }];
          })
        )
      : undefined;
    return {
      ...own,
      ...(slots ? { slots } : {}),
      ...(own.group
        ? {
            group: {
              ...own.group,
              elements: walk(own.group.elements, visit),
            },
          }
        : {}),
    };
  });

const has = (value: string | undefined): value is string =>
  typeof value === "string" && value.trim().length > 0;

/** The section's words, in order. */
export const wordsOf = (section: SectionWords): WordSlot[] => {
  const out: WordSlot[] = [
    {
      role: "eyebrow (a short line over the heading; may stay empty)",
      text: section.eyebrow ?? "",
    },
    { role: "heading", text: section.heading },
    { role: "body (may stay empty)", text: section.body },
  ];
  if (section.href) {
    out.push({ role: "link text", text: section.linkLabel ?? "" });
  }
  walk(section.slot?.elements ?? [], (element) => {
    if (has(element.text)) {
      out.push({ role: element.kind, text: element.text });
    }
    if (has(element.placeholder)) {
      out.push({
        role: `${element.kind} placeholder`,
        text: element.placeholder,
      });
    }
    return element;
  });
  return out.slice(0, MAX_WORD_SLOTS);
};

/** The section with its words replaced, in the order wordsOf read them. */
export const withWords = <S extends SectionWords>(
  section: S,
  texts: string[]
): S => {
  let at = 0;
  const next = (current: string) => {
    const value =
      at < texts.length && at < MAX_WORD_SLOTS ? texts[at] : current;
    at += 1;
    return value ?? current;
  };
  const eyebrow = next(section.eyebrow ?? "");
  const heading = next(section.heading);
  const body = next(section.body);
  const linkLabel = section.href
    ? next(section.linkLabel ?? "")
    : section.linkLabel;
  const elements = walk(section.slot?.elements ?? [], (element) => ({
    ...element,
    ...(has(element.text) ? { text: next(element.text) } : {}),
    ...(has(element.placeholder)
      ? { placeholder: next(element.placeholder) }
      : {}),
  }));
  return {
    ...section,
    body,
    eyebrow,
    heading,
    ...(linkLabel === undefined ? {} : { linkLabel }),
    ...(section.slot ? { slot: { ...section.slot, elements } } : {}),
  };
};

/** A neighbouring section in a line: what the page already says there. */
export const sectionLine = (section: SectionWords): string =>
  [section.heading, section.body]
    .filter(has)
    .join(": ")
    .replace(SPACES, " ")
    .slice(0, 240);
