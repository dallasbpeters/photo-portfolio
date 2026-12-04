import type { FramerValue } from "./framerComponent.js";
import { cleanKitShader } from "./kitShaders.js";
import { slugify } from "./pageRoute.js";
import type { PageContentSection } from "./pageSections.js";
import { cleanSectionFont, type SectionFont } from "./sectionFont.js";

/**
 * The page sections a Stage Menu (Framer) holds, as the page's own: its
 * opening card becomes the hero, and each link's card a section at that
 * link's anchor, with its title, words, picture, shader, text color, fonts,
 * button and tint. Once on the page they are designed like any section,
 * and the menu is no longer where they live.
 */

type Row = Record<string, FramerValue>;

const text = (row: Row, key: string): string =>
  typeof row[key] === "string" ? (row[key] as string) : "";

const COLOR = /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla|oklch)\([^;{}<>]{1,60}\))$/i;

const withInk = (font: SectionFont | undefined, ink: string) =>
  ink ? { ...font, color: ink } : font;

const sectionOf = (
  row: Row,
  placement: PageContentSection["placement"],
  id: string,
  anchor: string
): PageContentSection => {
  const ink = COLOR.test(text(row, "sectionInk"))
    ? text(row, "sectionInk")
    : "";
  const tint = COLOR.test(text(row, "tint")) ? text(row, "tint") : "";
  const image = text(row, "sectionImage");
  const shader = cleanKitShader(row.sectionShader);
  const opacity = row.sectionShaderOpacity;
  const headingFont = withInk(cleanSectionFont(row.sectionTitleFont), ink);
  const bodyFont = withInk(cleanSectionFont(row.sectionBodyFont), ink);
  return {
    anchor,
    body: text(row, "sectionText"),
    ...(bodyFont ? { bodyFont } : {}),
    eyebrow: "",
    ...(tint ? { fill: { angle: 180, colors: [tint], kind: "color" } } : {}),
    heading: text(row, "sectionTitle") || text(row, "label"),
    ...(headingFont ? { headingFont } : {}),
    href: text(row, "sectionCtaUrl"),
    id,
    ...(image.startsWith("https://")
      ? {
          image: { fit: "cover", opacity: 100, position: "center", url: image },
        }
      : {}),
    linkLabel: text(row, "sectionCtaLabel"),
    placement,
    ...(shader
      ? {
          shader,
          ...(typeof opacity === "number" ? { shaderOpacity: opacity } : {}),
        }
      : {}),
  };
};

/** The menu's cards as page sections: the opening card first. */
export const sectionsFromStageMenu = (
  props: Record<string, FramerValue>
): PageContentSection[] => {
  const out: PageContentSection[] = [];
  const front = props.frontCard;
  if (front && typeof front === "object" && !Array.isArray(front)) {
    const row = front as Row;
    if (text(row, "sectionTitle") || text(row, "sectionText")) {
      out.push(sectionOf(row, "hero", "stage-front", "home"));
    }
  }
  const links = Array.isArray(props.links) ? props.links : [];
  const used = new Set(["home"]);
  links.forEach((value, index) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return;
    }
    const row = value as Row;
    if (!(text(row, "sectionTitle") || text(row, "sectionText"))) {
      return;
    }
    let anchor = slugify(text(row, "label")) || `section-${index + 1}`;
    for (let n = 2; used.has(anchor); n += 1) {
      anchor = `${slugify(text(row, "label")) || "section"}-${n}`;
    }
    used.add(anchor);
    out.push(sectionOf(row, "section", `stage-${index}`, anchor));
  });
  return out;
};

/**
 * The page's sections with the menu's put in: a section the menu made
 * before (same id) is replaced, the page's own are kept, and a second hero
 * is not added beside one the page already has.
 */
export const withStageSections = (
  current: readonly PageContentSection[],
  made: readonly PageContentSection[]
): PageContentSection[] => {
  const ids = new Set(made.map((s) => s.id));
  const kept = current.filter((s) => !ids.has(s.id));
  const hasHero = kept.some((s) => s.placement === "hero");
  return [
    ...made.map((s) =>
      s.placement === "hero" && hasHero
        ? { ...s, placement: "section" as const }
        : s
    ),
    ...kept,
  ];
};

const CARD_KEYS = [
  "sectionTitle",
  "sectionText",
  "sectionImage",
  "sectionShader",
  "sectionShaderOpacity",
  "sectionInk",
  "sectionTitleFont",
  "sectionBodyFont",
  "sectionCtaLabel",
  "sectionCtaUrl",
];

const withoutCard = (row: Row): Row =>
  Object.fromEntries(
    Object.entries(row).filter(([k]) => !CARD_KEYS.includes(k))
  );

/**
 * The menu once its cards are on the page: each link goes to its section's
 * anchor (unless it already goes somewhere), and the cards are gone from
 * the menu, so nothing is drawn twice.
 */
export const menuWithoutCards = (
  props: Record<string, FramerValue>,
  made: readonly PageContentSection[]
): Record<string, FramerValue> => {
  const links = Array.isArray(props.links) ? props.links : [];
  return {
    ...props,
    frontCard: {},
    links: links.map((value, index) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        return value;
      }
      const row = value as Row;
      const section = made.find((s) => s.id === `stage-${index}`);
      return {
        ...withoutCard(row),
        ...(section && !text(row, "link")
          ? { link: `#${section.anchor}` }
          : {}),
      };
    }),
  };
};
