import { type ConceptSlot, cleanSlot } from "./conceptSlots.js";
import { cleanFramerProps, type FramerValue } from "./framerComponent.js";
import { cleanKitShader, type KitShader } from "./kitShaders.js";
import { slugify } from "./pageRoute.js";
import { cleanSectionStyle, type SectionStyle } from "./pageSectionStyle.js";
import { cleanSky, type SkyData } from "./pageSky.js";
import { cleanStory, type StoryData } from "./pageStory.js";
import { cleanElement } from "./reviewConcept.js";
import { cleanSectionFont, type SectionFont } from "./sectionFont.js";
import { sectionHref } from "./sectionHref.js";

export interface PageContentSection extends SectionStyle {
  anchor: string;
  body: string;
  bodyFont?: SectionFont;
  eyebrow: string;
  /** The eyebrow's face, size, color and spacing; unset, the body's face. */
  eyebrowFont?: SectionFont;
  heading: string;
  headingFont?: SectionFont;
  /** Components drawn in place of the heading (a logo for the words). */
  headingSlot?: ConceptSlot;
  href: string;
  id: string;
  linkLabel: string;
  /**
   * "stage": the Stage header (stageHeader.ts), one per page. "story": a
   * particle field scrubbed by scrolling (pageStory.ts).
   */
  placement: "hero" | "section" | "footer" | "stage" | "story" | "sky";
  shader?: KitShader;
  shaderOpacity?: number;
  /** A Sky section's clouds and time of day (pageSky.ts): one per page. */
  sky?: SkyData;
  /**
   * The section's slot: any page component (cards, buttons, images, Framer
   * components…), laid out the slot's way (column, row or grid, gap, align,
   * padding). Its elements sit at the top level, so a card in it has slots
   * of its own.
   */
  slot?: ConceptSlot;
  /** The Stage header's settings, by the Stage Menu's property names. */
  stage?: Record<string, FramerValue>;
  /** A Story section's chapters and particles. */
  story?: StoryData;
}
const key = /^[\w-]{1,80}$/;

/** A stored placement; a second hero or Stage header goes below the canvas. */
const placementOf = (
  role: unknown,
  taken: Set<string>
): PageContentSection["placement"] => {
  if (role === "footer" || role === "story") {
    return role;
  }
  if (
    (role === "hero" || role === "stage" || role === "sky") &&
    !taken.has(role)
  ) {
    taken.add(role);
    return role;
  }
  return "section";
};

/** A stored slot, its elements cleaned as top-level ones; none for the Stage header. */
const slotOf = (raw: unknown, placement: PageContentSection["placement"]) =>
  raw && typeof raw === "object" && placement !== "stage"
    ? { slot: cleanSlot(raw, -1, cleanElement) }
    : {};

/** A section's heading slot, kept while it holds something. */
const headingSlotOf = (raw: unknown) => {
  const slot =
    raw && typeof raw === "object"
      ? cleanSlot(raw, -1, cleanElement)
      : undefined;
  return slot?.elements.length ? { headingSlot: slot } : {};
};

export function cleanPageSections(value: unknown): PageContentSection[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const out: PageContentSection[] = [];
  const ids = new Set<string>();
  const anchors = new Set<string>(["main", "root"]);
  const taken = new Set<string>();
  for (const item of value.slice(0, 32)) {
    if (
      !item ||
      typeof item !== "object" ||
      typeof item.id !== "string" ||
      !key.test(item.id) ||
      ids.has(item.id)
    ) {
      continue;
    }
    const str = (k: string, limit = 160) =>
      typeof item[k] === "string" ? item[k].slice(0, limit) : "";
    const placement = placementOf(item.placement, taken);
    let anchor = slugify(str("anchor")) || "section";
    const base = anchor;
    let suffix = 2;
    while (anchors.has(anchor)) {
      anchor = `${base}-${suffix}`;
      suffix += 1;
    }
    ids.add(item.id);
    anchors.add(anchor);
    const shader = cleanKitShader(item.shader);
    out.push({
      anchor,
      body: str("body", 12_000),
      bodyFont: cleanSectionFont(item.bodyFont),
      eyebrow: str("eyebrow"),
      eyebrowFont: cleanSectionFont(item.eyebrowFont),
      heading: str("heading", 300),
      headingFont: cleanSectionFont(item.headingFont),
      href: sectionHref(str("href", 2000)),
      id: item.id,
      linkLabel: str("linkLabel"),
      placement,
      ...(placement === "stage" ? { stage: cleanFramerProps(item.stage) } : {}),
      ...(placement === "story" ? { story: cleanStory(item.story) } : {}),
      ...(placement === "sky" ? { sky: cleanSky(item.sky) } : {}),
      ...cleanSectionStyle(item),
      ...slotOf(item.slot, placement),
      ...headingSlotOf(item.headingSlot),
      ...(shader
        ? {
            shader,
            ...(Number.isFinite(item.shaderOpacity)
              ? {
                  shaderOpacity: Math.min(100, Math.max(0, item.shaderOpacity)),
                }
              : {}),
          }
        : {}),
    });
  }
  return out;
}
