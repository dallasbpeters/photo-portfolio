/**
 * Two small text settings of a concept layer, read from stored JSON: where
 * its words line up, and an input's type.
 */

/** Where a layer's words line up across its width. */
export const CONCEPT_TEXT_ALIGNS = [
  "left",
  "center",
  "right",
  "justify",
] as const;
export type ConceptTextAlign = (typeof CONCEPT_TEXT_ALIGNS)[number];

/** A stored text align, or nothing (drawn as the layer always was). */
export const cleanTextAlign = (
  value: unknown
): { textAlign?: ConceptTextAlign } =>
  CONCEPT_TEXT_ALIGNS.includes(value as ConceptTextAlign)
    ? { textAlign: value as ConceptTextAlign }
    : {};

const INPUT_TYPES = [
  "text",
  "email",
  "search",
  "url",
  "tel",
  "password",
] as const;
export type ConceptInputType = (typeof INPUT_TYPES)[number];

export const cleanInputType = (value: unknown): ConceptInputType =>
  INPUT_TYPES.includes(value as ConceptInputType)
    ? (value as ConceptInputType)
    : "text";
