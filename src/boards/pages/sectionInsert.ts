import type { PageContentSection } from "../../../config/pageSections.js";
import { defaultSky } from "../../../config/pageSky.js";
import { defaultStory, MAX_STORY_COLORS } from "../../../config/pageStory.js";
import {
  designedSection,
  SECTION_DESIGNS,
  type SectionDesignId,
} from "../../../config/sectionDesigns.js";
import { styledLikeThePage } from "../../../config/sectionShared.js";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

/** An Insert tile's value that adds a page section of one design. */
export const SECTION_INSERT = "section:";

/** The most sections a page holds. */
export const MAX_PAGE_SECTIONS = 32;

/** The section types that are not a design of a content section. */
const SPECIAL_TYPES = [
  { label: "Hero (on the canvas)", value: "hero" },
  { label: "Footer", value: "footer" },
  { label: "Stage header (menu)", value: "stage" },
  { label: "Story (particles on scroll)", value: "story" },
  { label: "Sky (clouds behind the page)", value: "sky" },
] as const;

/** Every section design and section type, as Insert tiles. */
export const sectionTiles = () => [
  ...SECTION_DESIGNS.map((design) => ({
    hint: "Section",
    label: design.label,
    value: `${SECTION_INSERT}${design.id}`,
  })),
  ...SPECIAL_TYPES.map((type) => ({
    hint: "Section type",
    label: type.label,
    value: `${SECTION_INSERT}${type.value}`,
  })),
];

/**
 * The sections with one given a new placement. A page has one hero and one
 * Stage header: taking either moves the one that had it below the canvas.
 */
export const placedAs = (
  sections: PageContentSection[],
  id: string,
  value: string,
  /** A new Story's particle colors: the brand kit's. */
  storyColors: string[] = []
): PageContentSection[] => {
  const placement: PageContentSection["placement"] =
    value === "hero" ||
    value === "stage" ||
    value === "footer" ||
    value === "story" ||
    value === "sky"
      ? value
      : "section";
  const single =
    placement === "hero" || placement === "stage" || placement === "sky";
  return sections.map((s) => {
    if (s.id === id) {
      return {
        ...s,
        placement,
        ...(placement === "stage" ? { stage: s.stage ?? {} } : {}),
        ...(placement === "story"
          ? { story: s.story ?? { ...defaultStory(), colors: storyColors } }
          : {}),
        ...(placement === "sky" ? { sky: s.sky ?? defaultSky() } : {}),
      };
    }
    return single && s.placement === placement
      ? { ...s, placement: "section" }
      : s;
  });
};

/**
 * A new section at the end of the page: the page's section style, then the
 * design's words and components (config/sectionDesigns.ts).
 */
export const newSection = (
  sections: PageContentSection[],
  design: SectionDesignId,
  doc: Editor["doc"]
): PageContentSection =>
  designedSection(
    styledLikeThePage(
      {
        anchor: `section-${sections.length + 1}`,
        body: "",
        eyebrow: "",
        heading: "New section",
        href: "",
        id: crypto.randomUUID(),
        linkLabel: "",
        placement: "section",
      },
      sections
    ),
    design,
    doc
  );

/** Adds a section of the design an Insert tile names; false if not one. */
export const insertSection = (
  editor: Editor,
  value: string,
  /** Told the new section's id, to select it. */
  onMade?: (id: string) => void,
  /** The section it goes after (the canvas's "+"); else the end of the page. */
  after?: string
): boolean => {
  if (!value.startsWith(SECTION_INSERT)) {
    return false;
  }
  const id = value.slice(SECTION_INSERT.length);
  const design = SECTION_DESIGNS.find((d) => d.id === id);
  const special = SPECIAL_TYPES.find((type) => type.value === id);
  const current = editor.page.sections ?? [];
  if (!(design || special) || current.length >= MAX_PAGE_SECTIONS) {
    return true;
  }
  const made = newSection(current, design?.id ?? "blank", editor.doc);
  const at = after ? current.findIndex((x) => x.id === after) + 1 : 0;
  const all =
    at > 0
      ? [...current.slice(0, at), made, ...current.slice(at)]
      : [...current, made];
  const storyColors = (editor.doc?.palette ?? [])
    .map((entry) => entry.value)
    .filter(Boolean)
    .slice(0, MAX_STORY_COLORS);
  editor.write({
    ...editor.resolved,
    // A special type takes its placement as Section type does.
    sections: special
      ? placedAs(all, made.id, special.value, storyColors)
      : all,
  });
  onMade?.(made.id);
  return true;
};
