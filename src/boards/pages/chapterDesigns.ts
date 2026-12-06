import type { BrandKitDoc } from "../../../config/brandKit.js";
import { CHAPTER_LOOK, type StoryChapter } from "../../../config/pageStory.js";
import {
  designedSection,
  SECTION_DESIGNS,
  type SectionDesignId,
} from "../../../config/sectionDesigns.js";

/**
 * A Story chapter made from any section design (config/sectionDesigns.ts):
 * features, steps, numbers, logos, testimonials, pricing, FAQ, team,
 * gallery, picture and words, call to action, contact. The design's words
 * and components go into the chapter, which lays them out its own way,
 * scrolled over the particles.
 */

export const CHAPTER_DESIGN_OPTIONS = SECTION_DESIGNS.map((d) => ({
  label: d.label,
  value: d.id,
}));

/** A design's heading, words and components, as a chapter holds them. */
export const chapterContent = (
  design: SectionDesignId,
  doc: BrandKitDoc | null | undefined
): Pick<StoryChapter, "body" | "heading" | "slot"> => {
  const made = designedSection(
    {
      anchor: "chapter",
      body: "",
      eyebrow: "",
      heading: "New chapter",
      href: "",
      id: "chapter",
      linkLabel: "",
      placement: "section",
    },
    design,
    doc
  );
  return {
    body: made.body,
    heading: made.heading || "New chapter",
    ...(made.slot ? { slot: made.slot } : {}),
  };
};

/** A new chapter in a design, its particles scattered until shaped. */
export const chapterFromDesign = (
  design: SectionDesignId,
  doc: BrandKitDoc | null | undefined
): StoryChapter => ({
  formation: "scatter",
  id: `chapter-${crypto.randomUUID().slice(0, 8)}`,
  word: "",
  ...CHAPTER_LOOK,
  ...chapterContent(design, doc),
});
