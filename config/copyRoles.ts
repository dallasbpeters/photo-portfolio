/**
 * What a text layer is for in a design: its job, kept on the layer
 * (config.copyRole) so the Brand panel's writer fills it with the right
 * words (api/_lib/frameCopy.ts). Layers made from a Studio layout are
 * labelled as they are made (layoutFrame.ts); others may have none.
 */
export const COPY_ROLES = [
  "kicker",
  "headline",
  "body",
  "cta",
  "handle",
] as const;
export type CopyRole = (typeof COPY_ROLES)[number];

export const isCopyRole = (value: unknown): value is CopyRole =>
  typeof value === "string" &&
  (COPY_ROLES as readonly string[]).includes(value);

/** What each role is, for the writer. */
export const COPY_ROLE_NOTES: Record<CopyRole, string> = {
  body: "body: a sentence or two under the headline",
  cta: "button: 2 to 4 words, a verb first",
  handle: "handle or site: the brand's own, never made up",
  headline: "headline: short, the main line",
  kicker: "small line over the headline: a label, at most 5 words",
};
