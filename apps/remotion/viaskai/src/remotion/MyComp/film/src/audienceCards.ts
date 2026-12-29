import type { AudienceKey } from "../../../../../types/audiences";
import type { ArtName } from "./audienceArt";
import type { IconName } from "./audienceIcons";
import type { SceneName } from "./scenes3d/index.mjs";

/**
 * How each audience's cards look: the colors, drawings and icons its cards
 * have on the site (Site Content and Who It's For in Airtable). No color and
 * no drawing comes twice within one audience.
 */

export interface CardLook {
  art: ArtName;
  /** A 3D scene to show in place of the line drawing. */
  scene?: SceneName;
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
    { art: "dots", color: COLOR.mint, icon: "cap", scene: "fill" },
    { art: "grid", color: COLOR.ink, icon: "upload", scene: "upload" },
    {
      art: "layers",
      color: COLOR.warning,
      icon: "search",
      scene: "literature",
    },
    { art: "target", color: COLOR.purple, icon: "link", scene: "source" },
  ],
  biostatisticians: [
    { art: "sunburst", color: COLOR.yellow, icon: "table", scene: "gather" },
    { art: "grid", color: COLOR.primary, icon: "table", scene: "untouched" },
    { art: "target", color: COLOR.ink, icon: "link", scene: "source" },
    { art: "flow", color: COLOR.warning, icon: "pen", scene: "person" },
  ],
  clinicalSponsors: [
    { art: "bubbles", color: COLOR.purple, icon: "building", scene: "gather" },
    { art: "dots", color: COLOR.info, icon: "document", scene: "plan" },
    {
      art: "sunburst",
      color: COLOR.yellow,
      icon: "approve",
      scene: "approval",
    },
    { art: "layers", color: COLOR.mint, icon: "lock", scene: "vault" },
  ],
  communicationsAgencies: [
    { art: "network", color: COLOR.info, icon: "people", scene: "claim" },
    { art: "grid", color: COLOR.mint, icon: "folder", scene: "dashboard" },
    { art: "sunburst", color: COLOR.ink, icon: "people", scene: "roles" },
    { art: "target", color: COLOR.warning, icon: "search", scene: "searchlog" },
  ],
  medicalWriting: [
    { art: "flow", color: COLOR.warning, icon: "pen", scene: "carry" },
    { art: "sunburst", color: COLOR.purple, icon: "link", scene: "source" },
    { art: "target", color: COLOR.info, icon: "check", scene: "checks" },
    { art: "layers", color: COLOR.primary, icon: "pen", scene: "proposal" },
  ],
  regulatoryTeams: [
    { art: "layers", color: COLOR.ink2, icon: "shield", scene: "trail" },
    { art: "sunburst", color: COLOR.mint, icon: "approve", scene: "record" },
    { art: "grid", color: COLOR.ink, icon: "link", scene: "fulltext" },
    { art: "dots", color: COLOR.yellow, icon: "chat", scene: "comments" },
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
