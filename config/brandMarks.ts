/**
 * Lines a brand marks in its notes or voice: "EMAIL: hello@example.com". They
 * fill the brand's layouts and stationery (studio/layouts/brandCopy.ts).
 */

export const MARKED =
  /^\s*(HEADLINE|TAGLINE|CTA|NAME|TITLE|COMPANY|EMAIL|PHONE|ADDRESS)\s*:\s*(.+)$/gim;

/** Only the marked lines of a text, the rest of it left out. */
export const markedLinesOf = (text: string): string =>
  [...text.matchAll(MARKED)].map((match) => match[0].trim()).join("\n");
