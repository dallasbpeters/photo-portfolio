import type { AudienceKey } from "../../../../../types/audiences";
import type { ArtName } from "./audienceArt";
import type { IconName } from "./audienceIcons";

/**
 * How each audience's cards look: the colors, drawings and icons its cards
 * have on the site (Site Content and Who It's For in Airtable). No color and
 * no drawing comes twice within one audience.
 */

export interface CardLook {
  art: ArtName;
  color: string;
  icon: IconName;
}

const COLOR = {
  info: "#2a90d8",
  ink: "#2c312b",
  ink2: "#636861",
  mint: "#00ab8c",
  primary: "#0d23bd",
  purple: "#8489ff",
  warning: "#d95f1f",
  yellow: "#e3c51f",
};

/** The opening card, then the three points. */
export const CARDS: Record<
  AudienceKey,
  [CardLook, CardLook, CardLook, CardLook]
> = {
  academicResearchers: [
    { art: "dots", color: COLOR.mint, icon: "cap" },
    { art: "grid", color: COLOR.ink, icon: "upload" },
    { art: "layers", color: COLOR.warning, icon: "search" },
    { art: "target", color: COLOR.purple, icon: "link" },
  ],
  biostatisticians: [
    { art: "sunburst", color: COLOR.yellow, icon: "table" },
    { art: "grid", color: COLOR.primary, icon: "table" },
    { art: "target", color: COLOR.ink, icon: "link" },
    { art: "flow", color: COLOR.warning, icon: "pen" },
  ],
  clinicalSponsors: [
    { art: "bubbles", color: COLOR.purple, icon: "building" },
    { art: "dots", color: COLOR.info, icon: "document" },
    { art: "sunburst", color: COLOR.yellow, icon: "approve" },
    { art: "layers", color: COLOR.mint, icon: "lock" },
  ],
  communicationsAgencies: [
    { art: "network", color: COLOR.info, icon: "people" },
    { art: "grid", color: COLOR.mint, icon: "folder" },
    { art: "sunburst", color: COLOR.ink, icon: "people" },
    { art: "target", color: COLOR.warning, icon: "search" },
  ],
  medicalWriting: [
    { art: "flow", color: COLOR.warning, icon: "pen" },
    { art: "sunburst", color: COLOR.purple, icon: "link" },
    { art: "target", color: COLOR.info, icon: "check" },
    { art: "layers", color: COLOR.primary, icon: "pen" },
  ],
  regulatoryTeams: [
    { art: "layers", color: COLOR.ink2, icon: "shield" },
    { art: "sunburst", color: COLOR.mint, icon: "approve" },
    { art: "grid", color: COLOR.ink, icon: "link" },
    { art: "dots", color: COLOR.yellow, icon: "chat" },
  ],
};

const CREAM = "#faf9f5";
const BLACK = "#000000";

const linear = (value: number) => {
  const c = value / 255;
  return c <= 0.039_28 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** Black or cream, whichever stands out more on the color: the site's rule. */
export const wordsOn = (color: string): string => {
  const [r, g, b] = [1, 3, 5].map((i) =>
    linear(Number.parseInt(color.slice(i, i + 2), 16))
  );
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (light + 0.05) / 0.05 >= 0.96 / (light + 0.05) ? BLACK : CREAM;
};
