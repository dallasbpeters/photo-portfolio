import type { FramerValue } from "./framerComponent.js";
import {
  DEFAULT_HERO_LAYOUT,
  DEFAULT_SECTION_LAYOUT,
} from "./pageSectionStyle.js";
import type { PageContentSection } from "./pageSections.js";
import type { SectionFont } from "./sectionFont.js";

/**
 * The page's section style, set once for every section: the words' width,
 * the heading and body fonts, and the text color. Setting one writes it to
 * every section (and the Stage Menu's cards), so they stay alike; a section
 * changed by itself afterwards keeps its own until the next page-wide change.
 */
export interface SharedSectionStyle {
  bodyFont?: SectionFont;
  color?: string;
  eyebrowFont?: SectionFont;
  headingFont?: SectionFont;
  /** The words' width, in rem. */
  maxWidth: number;
}

const isPlain = (value: unknown): value is Record<string, FramerValue> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const laidOut = (s: PageContentSection) =>
  s.placement !== "stage" && s.placement !== "sky";

/** The page's section style as it stands: read from its first section. */
export const sharedSectionStyle = (
  sections: PageContentSection[]
): SharedSectionStyle => {
  const first = sections.find(laidOut);
  const color = first?.bodyFont?.color;
  return {
    bodyFont: first?.bodyFont,
    color: typeof color === "string" ? color : undefined,
    eyebrowFont: first?.eyebrowFont,
    headingFont: first?.headingFont,
    maxWidth: first?.layout?.maxWidth ?? DEFAULT_SECTION_LAYOUT.maxWidth,
  };
};

/** A Stage Menu card with the page's fonts and text color. */
const styledCard = (
  card: FramerValue | undefined,
  patch: Partial<SharedSectionStyle>
): FramerValue | undefined => {
  if (!isPlain(card)) {
    return card;
  }
  return {
    ...card,
    ...(patch.headingFont ? { sectionTitleFont: patch.headingFont } : {}),
    ...(patch.bodyFont ? { sectionBodyFont: patch.bodyFont } : {}),
    ...(patch.color ? { sectionInk: patch.color } : {}),
  };
};

const styledStage = (
  stage: Record<string, FramerValue> | undefined,
  patch: Partial<SharedSectionStyle>
) => {
  if (!stage) {
    return stage;
  }
  const front = styledCard(stage.frontCard, patch);
  return {
    ...stage,
    ...(front === undefined ? {} : { frontCard: front }),
    ...(Array.isArray(stage.links)
      ? {
          links: stage.links.map(
            (link) => styledCard(link, patch) ?? link
          ) as FramerValue[],
        }
      : {}),
  };
};

/** One section with the page's style laid over it. */
const styledSection = (
  s: PageContentSection,
  patch: Partial<SharedSectionStyle>
): PageContentSection => {
  if (s.placement === "sky") {
    return s;
  }
  if (s.placement === "stage") {
    return { ...s, stage: styledStage(s.stage, patch) };
  }
  // The text color rides on the body font, as each section stores it.
  const color = patch.color ?? s.bodyFont?.color;
  const bodyFont = patch.bodyFont
    ? { ...patch.bodyFont, ...(color ? { color } : {}) }
    : s.bodyFont;
  const withColor =
    patch.color && !patch.bodyFont
      ? { ...(s.bodyFont ?? {}), color: patch.color }
      : bodyFont;
  const base =
    s.layout ??
    (s.placement === "hero" ? DEFAULT_HERO_LAYOUT : DEFAULT_SECTION_LAYOUT);
  return {
    ...s,
    ...(patch.headingFont ? { headingFont: patch.headingFont } : {}),
    ...(patch.eyebrowFont ? { eyebrowFont: patch.eyebrowFont } : {}),
    ...(withColor ? { bodyFont: withColor } : {}),
    ...(patch.maxWidth === undefined
      ? {}
      : { layout: { ...base, maxWidth: patch.maxWidth } }),
  };
};

/** Every section (and the menu's cards) with the page's style set on it. */
export const withSharedSectionStyle = (
  sections: PageContentSection[],
  patch: Partial<SharedSectionStyle>
): PageContentSection[] => sections.map((s) => styledSection(s, patch));

/** A new section, styled as the page's sections are. */
export const styledLikeThePage = (
  section: PageContentSection,
  sections: PageContentSection[]
): PageContentSection => {
  const shared = sharedSectionStyle(sections);
  return sections.some(laidOut)
    ? styledSection(section, {
        ...shared,
        bodyFont: shared.bodyFont,
        eyebrowFont: shared.eyebrowFont,
        headingFont: shared.headingFont,
      })
    : section;
};
