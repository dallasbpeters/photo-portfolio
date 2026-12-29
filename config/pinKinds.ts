/**
 * What a review note is: how its pin is drawn and how the list reads.
 *
 * Its own dependency-free module because config/theme.ts needs it for the pin
 * colours, and the theme is on every public page: importing it from
 * config/review.ts took the review, proposal and page-design modules along.
 */
export type PinKind =
  | "issue"
  | "recommendation"
  | "suggestion"
  | "praise"
  | "accessibility";

export const PIN_KINDS: PinKind[] = [
  "issue",
  "recommendation",
  "suggestion",
  "praise",
  "accessibility",
];
