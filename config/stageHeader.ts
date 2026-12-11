import type { FramerComponent, FramerValue } from "./framerComponent.js";

/**
 * The Stage header section type: the site's logo and Menu button, and the
 * menu they open (side panel, links, footer links, the page shrinking and
 * tilting away, the sheet stack, motion). It runs the app's own copy of the
 * Stage Menu (public/modules/stage-menu/StageMenu.js), with every setting
 * kept on the section and edited as a field.
 */

/** Where the app hosts the Stage Menu module. */
export const STAGE_MODULE_PATH = "/modules/stage-menu/StageMenu.js";

/** One Stage header per page. */
export const STAGE_PLACEMENT = "stage";

/** The header's height on the canvas, where only the bar is drawn. */
export const STAGE_BAR_HEIGHT = 96;

/** The section's settings as the component the page runs. */
export const stageComponentOf = (
  props: Record<string, FramerValue>,
  origin: string
): FramerComponent => ({
  name: "Stage header",
  props,
  scope: "page",
  url: `${origin}${STAGE_MODULE_PATH}`,
});

/** The Stage Menu's own sheet colors, for links that have none yet. */
const DEFAULT_TINTS = ["#E7E1D6", "#C9B79C", "#6F7C72", "#2F3A4A"];

interface ContentTarget {
  anchor: string;
  heading: string;
  placement: string;
}

/**
 * The menu's links pointed at the page's Content sections, in their order:
 * each link named by its section's heading and going to `#anchor`. A link
 * already there keeps its sheet color.
 */
export const linksToContent = (
  props: Record<string, FramerValue>,
  sections: ContentTarget[]
): Record<string, FramerValue> => {
  const was = Array.isArray(props.links) ? props.links : [];
  const links = sections
    .filter((s) => s.placement === "section")
    .map((s, i) => {
      const old = was[i];
      const tint =
        old && typeof old === "object" && !Array.isArray(old)
          ? old.tint
          : undefined;
      return {
        label: s.heading || s.anchor,
        link: `#${s.anchor}`,
        newTab: false,
        tint:
          typeof tint === "string"
            ? tint
            : (DEFAULT_TINTS[i % DEFAULT_TINTS.length] ?? "#E7E1D6"),
      };
    });
  return { ...props, links };
};

/** Where a card's words, or its blocks, line up across it (stageCard.css). */
export const CARD_ALIGNS = ["same", "left", "center", "right"] as const;

/**
 * Each width's own alignment, kept beside desktop's: the words' (desktop's
 * is in the fonts) and the blocks' (desktop's is Blocks across). The builder
 * writes them from the same fields in Phone or Tablet view.
 */
export const CARD_WIDTH_KEYS = {
  align: { phone: "sectionAlignPhone", tablet: "sectionAlignTablet" },
  block: { phone: "sectionBlockPhone", tablet: "sectionBlockTablet" },
} as const;

const alignField = (title: string) => ({
  defaultValue: "same",
  options: [...CARD_ALIGNS],
  optionTitles: ["Same as desktop", "Left", "Center", "Right"],
  title,
  type: "enum",
});

/**
 * What each menu card (and the opening card) holds, added to the Stage
 * Menu's link settings: shown in the builder and read by the page runtime.
 */
export const STAGE_CARD_FIELDS = {
  sectionAlignPhone: alignField("Words across (phone)"),
  sectionAlignTablet: alignField("Words across (tablet)"),
  sectionBlock: {
    defaultValue: "same",
    options: [...CARD_ALIGNS],
    optionTitles: ["Same as the words", "Left", "Center", "Right"],
    title: "Blocks across",
    type: "enum",
  },
  sectionBlockPhone: alignField("Blocks across (phone)"),
  sectionBlockTablet: alignField("Blocks across (tablet)"),
  sectionBodyFont: { title: "Body font", type: "font" },
  sectionCtaLabel: { title: "Button text", type: "string" },
  sectionCtaUrl: { title: "Button link", type: "link" },
  sectionFill: { title: "Card background color", type: "color" },
  sectionImage: { title: "Card image", type: "image" },
  sectionInk: { defaultValue: "#faf9f6", title: "Text color", type: "color" },
  sectionShader: { title: "Card shader", type: "cardshader" },
  sectionShaderOpacity: {
    defaultValue: 100,
    max: 100,
    min: 0,
    title: "Shader opacity (%)",
    type: "number",
  },
  sectionSlot: { title: "Card slot", type: "cardslot" },
  sectionStudio: { title: "Card background (Studio)", type: "cardstudio" },
  sectionText: { title: "Body", type: "multilinestring" },
  sectionTitle: { title: "Title", type: "string" },
  sectionTitleFont: { title: "Title font", type: "font" },
  sectionTitleFont2: { title: "Title font 2", type: "font" },
  sectionTitleWords: { title: "Title words in font 2", type: "cardwords" },
} as const;

/**
 * The Stage Menu's own slots: each holds any page component, laid out its
 * own way. Start sits after the logo, End before the Menu button; Panel top
 * and Panel bottom sit above the links and under the footer links.
 */
export const STAGE_SLOT_FIELDS = {
  endSlot: {
    title: "Header end slot (before the Menu button)",
    type: "cardslot",
  },
  panelBottomSlot: {
    title: "Panel bottom slot (in the open menu, under the footer)",
    type: "cardslot",
  },
  panelTopSlot: {
    title: "Panel top slot (in the open menu, above the links)",
    type: "cardslot",
  },
  startSlot: { title: "Header start slot (beside the logo)", type: "cardslot" },
} as const;

/** Where each slot draws, by the key the menu reads (StageMenu.js). */
export const STAGE_SLOT_KEYS = {
  endSlot: "end",
  panelBottomSlot: "panelBottom",
  panelTopSlot: "panelTop",
  startSlot: "start",
} as const;

const WORD_PLACE = /^\d{1,3}$/;

/** A card's title words painted in Title font 2, by their places ("1,2"). */
export const titleWordsOf = (value: unknown): Set<number> =>
  new Set(
    typeof value === "string"
      ? value
          .split(",")
          .map((s) => s.trim())
          .filter((s) => WORD_PLACE.test(s))
          .map(Number)
      : []
  );
