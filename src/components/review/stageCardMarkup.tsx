import { renderToStaticMarkup } from "react-dom/server";
import { cleanSlot } from "../../../config/conceptSlots.js";
import {
  type FramerComponent,
  type FramerValue,
  isStageMenu,
} from "../../../config/framerComponent.js";
import { cleanKitShader } from "../../../config/kitShaders.js";
import { cleanElement } from "../../../config/reviewConcept.js";
import {
  cleanSectionFont,
  type SectionFont,
} from "../../../config/sectionFont.js";
import { sectionHref } from "../../../config/sectionHref.js";
import {
  CARD_ALIGNS,
  CARD_WIDTH_KEYS,
  STAGE_SLOT_KEYS,
  titleWordsOf,
} from "../../../config/stageHeader.js";
import { sectionShaderDocument } from "../../boards/pages/PageSectionShader";
import { Slot } from "./ConceptSlotsView";
import { ReviewConceptElementView } from "./ReviewConceptElementView";
export interface StageCards {
  front: string;
  items: string[];
  /** The menu's own slots (STAGE_SLOT_KEYS), as markup. */
  slots?: Record<string, string>;
}
const ENTITIES: Record<string, string> = {
  "'": "&#39;",
  '"': "&quot;",
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
};
const SPECIAL = /[&<>"']/g;
const SPACES = /(\s+)/;
const BREAKS_CSS = /[;{}<>\\]/;
const escapeCardHtml = (value: string) =>
  value.replace(SPECIAL, (c) => ENTITIES[c]);
const properties = {
  color: "color",
  fontFamily: "font-family",
  fontSize: "font-size",
  fontStyle: "font-style",
  fontWeight: "font-weight",
  letterSpacing: "letter-spacing",
  lineHeight: "line-height",
  // A variable, so the card's tablet and phone alignment can win over it.
  textAlign: "--card-text-align",
};
/** Where a narrower body sits across the card, by its words' alignment. */
const INLINE: Record<string, string> = {
  center: "auto",
  end: "auto 0",
  right: "auto 0",
};
/** The most of the card's width (cqi) a title or body size may take. */
const FIT_CQI = { body: 6, title: 14 } as const;

function fontCss(value?: SectionFont, fit?: keyof typeof FIT_CQI) {
  const styles: string[] = [];
  for (const [key, prop] of Object.entries(properties)) {
    const raw = value?.[key];
    if (raw === undefined || BREAKS_CSS.test(String(raw))) {
      continue;
    }
    const px =
      typeof raw === "number" && ["fontSize", "letterSpacing"].includes(key);
    const size = `${raw}${px ? "px" : ""}`;
    // On a phone a desktop-sized title shrinks to fit, word by word.
    styles.push(
      `${prop}:${fit && key === "fontSize" ? `min(${size},${FIT_CQI[fit]}cqi)` : size}`
    );
    // The body is narrower than the card's words (a reading width): it sits
    // where its words do, so centered words are centered on the card, not in
    // a box at its left edge.
    if (key === "textAlign") {
      styles.push(`--card-p-inline:${INLINE[String(raw)] ?? "0 auto"}`);
    }
  }
  return escapeCardHtml(styles.join(";"));
}
function cardImage(value: string) {
  if (!value) {
    return "";
  }
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) {
      return "";
    }
    return `background-image:url(${JSON.stringify(url.href)})`;
  } catch {
    return "";
  }
}
/**
 * Where the card's words sit across it, by their alignment: centered words
 * in the middle of the card, not centered in a box at its left edge.
 */
const cardJustify = (align: unknown) => {
  if (align === "center") {
    return "--card-justify:center";
  }
  return align === "right" || align === "end" ? "--card-justify:end" : "";
};

/** A stored alignment, or null for "Same as…". */
const alignOf = (value: FramerValue | undefined) =>
  CARD_ALIGNS.includes(value as (typeof CARD_ALIGNS)[number]) &&
  value !== "same"
    ? String(value)
    : null;

/**
 * The card's own words and blocks alignment on tablet and phone, as
 * attributes its CSS reads by the page's width (stageCard.css). "Same as
 * desktop" adds none.
 */
const alignAt = (value: Record<string, FramerValue>) =>
  // Blocks placed on their own stay put when the words move on a phone.
  (alignOf(value.sectionBlock)
    ? ` data-block="${alignOf(value.sectionBlock)}"`
    : "") +
  (["phone", "tablet"] as const)
    .flatMap((width) =>
      (["align", "block"] as const).map((kind) => {
        const align = alignOf(value[CARD_WIDTH_KEYS[kind][width]]);
        return align ? ` data-${kind}-${width}="${align}"` : "";
      })
    )
    .join("");

/**
 * The title, its painted words set in Title font 2 (CardTitleWords.tsx).
 * Only that font's family, weight, style and color: size and alignment
 * stay the title's.
 */
const titleHtml = (
  title: string,
  font2: SectionFont | null | undefined,
  words: FramerValue | undefined
) => {
  const painted = titleWordsOf(words);
  if (!(font2 && painted.size)) {
    return escapeCardHtml(title);
  }
  const { fontSize: _size, textAlign: _align, ...face } = font2;
  let n = -1;
  return title
    .split(SPACES)
    .map((part) => {
      if (part.trim() === "") {
        return escapeCardHtml(part);
      }
      n += 1;
      return painted.has(n)
        ? `<span style="${fontCss(face as SectionFont)}">${escapeCardHtml(part)}</span>`
        : escapeCardHtml(part);
    })
    .join("");
};

/** A card's own background color, under its picture and shader. */
const cardFill = (color: string) =>
  color && !BREAKS_CSS.test(color) ? `background-color:${color}` : "";

/** A card's Studio background, when it has one: shown in place of its image. */
const studioUrl = (value: FramerValue | undefined) =>
  value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  typeof value.url === "string"
    ? value.url
    : "";
let conceptRules: string | undefined;
const CARRIED_RULES = /concept|canvas-component/;
/**
 * The page's own rules for drawing components, carried into the card: the
 * card is drawn in the Stage Menu's frame, which has none of the app's CSS.
 */
function conceptCss() {
  if (conceptRules !== undefined || typeof document === "undefined") {
    return conceptRules ?? "";
  }
  const rules: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules)) {
        // Components' rules, and the canvas artwork's sizing.
        if (CARRIED_RULES.test(rule.cssText)) {
          rules.push(rule.cssText);
        }
      }
    } catch {
      // A sheet from another origin can't be read.
    }
  }
  conceptRules = rules.join("\n").replaceAll("</", "<\\/");
  return conceptRules;
}
const CARD_BOX = "stage-card-slot";
const MENU_BOX = "stm-slot-body";
/** Each slot's markup, drawn ahead (prepareSlotMarkup), by box and value. */
const drawn = new Map<string, string>();
const MAX_DRAWN = 200;

/** A card's slot: its components drawn as static markup, the slot's layout kept. */
/**
 * The card's slot where its place says: in place of the title (a logo
 * where the words were), before the words, or after them.
 */
const slotAround = (
  place: "before" | "heading" | undefined,
  slot: string,
  title: string
) => ({
  after: place ? "" : slot,
  before: place === "before" ? slot : "",
  titleMarkup: place === "heading" && slot ? slot : title,
});

/** Where a card's slot sits (ConceptSlot place); none: after the words. */
const slotPlaceOf = (value: FramerValue | undefined) => {
  const place =
    value && typeof value === "object" && !Array.isArray(value)
      ? value.place
      : undefined;
  return place === "before" || place === "heading" ? place : undefined;
};

function slotMarkup(value: FramerValue | undefined, box = CARD_BOX) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return "";
  }
  const key = `${box}:${JSON.stringify(value)}`;
  const ready = drawn.get(key);
  if (ready !== undefined) {
    return ready;
  }
  const html = drawSlot(value, box);
  if (drawn.size >= MAX_DRAWN) {
    drawn.clear();
  }
  drawn.set(key, html);
  return html;
}

const SLOT_BOXES: Record<string, string> = {
  sectionSlot: CARD_BOX,
  ...Object.fromEntries(Object.keys(STAGE_SLOT_KEYS).map((k) => [k, MENU_BOX])),
};

/**
 * Draws every Stage Menu slot in a page ahead of the page's own render.
 * React can't render to markup inside another markup render (its hooks
 * break), and the published page is one, so the slots are drawn first and
 * the page's render reads them back.
 */
export function prepareSlotMarkup(value: unknown, depth = 0): void {
  if (depth > 24 || !value || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      prepareSlotMarkup(item, depth + 1);
    }
    return;
  }
  for (const [key, item] of Object.entries(value)) {
    const box = SLOT_BOXES[key];
    if (box) {
      slotMarkup(item as FramerValue, box);
    }
    prepareSlotMarkup(item, depth + 1);
  }
}

function drawSlot(value: { [key: string]: FramerValue }, box: string) {
  const slot = cleanSlot(value, -1, cleanElement);
  if (slot.elements.length === 0) {
    return "";
  }
  const html = renderToStaticMarkup(
    <Slot
      draw={(element) => (
        <ReviewConceptElementView element={element} key={element.id} />
      )}
      name="body"
      slot={slot}
    />
  );
  return `<style>${conceptCss()}</style><div class="${box}">${html}</div>`;
}
// Runs while both the React editor and the static site renderer are drawing.
// Plain markup keeps the card independent of the enclosing React renderer.
function markup(value: FramerValue | undefined, opening = false): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return "";
  }
  const string = (k: string) => (typeof value[k] === "string" ? value[k] : "");
  const title = string("sectionTitle"),
    body = string("sectionText"),
    image = cardImage(studioUrl(value.sectionStudio) || string("sectionImage"));
  const shader = cleanKitShader(value.sectionShader),
    href = sectionHref(string("sectionCtaUrl"));
  const slot = slotMarkup(value.sectionSlot);
  const fill = string("sectionFill");
  if (
    !(title || body || shader || href || slot || fill || (opening && image))
  ) {
    return "";
  }
  const heading = cleanSectionFont(value.sectionTitleFont),
    bodyFont = cleanSectionFont(value.sectionBodyFont),
    heading2 = cleanSectionFont(value.sectionTitleFont2);
  const sheets = [
    ...new Set([
      heading?.fontStylesheet,
      bodyFont?.fontStylesheet,
      heading2?.fontStylesheet,
    ]),
  ]
    .filter((s): s is string => typeof s === "string")
    .map((s) => `<link rel="stylesheet" href="${escapeCardHtml(s)}">`)
    .join("");
  const opacity =
    (typeof value.sectionShaderOpacity === "number"
      ? Math.min(100, Math.max(0, value.sectionShaderOpacity))
      : 100) / 100;
  const background = shader
    ? `<iframe class="site-section__shader" allow="webgpu *" aria-hidden="true" tabindex="-1" title="${escapeCardHtml(shader.name)}" sandbox="allow-scripts" loading="lazy" style="opacity:${opacity}" srcdoc="${escapeCardHtml(sectionShaderDocument(shader))}"></iframe>`
    : "";
  const tag = opening ? "h1" : "h2";
  const ink = string("sectionInk");
  const surface = escapeCardHtml(
    [
      image,
      `color:${ink && !BREAKS_CSS.test(ink) ? ink : "#faf9f6"}`,
      // Blocks sit where Blocks across says, else where the words line up.
      cardJustify(
        alignOf(value.sectionBlock) ?? heading?.textAlign ?? bodyFont?.textAlign
      ),
      cardFill(string("sectionFill")),
    ]
      .filter(Boolean)
      .join(";")
  );
  const button =
    href && string("sectionCtaLabel")
      ? `<a href="${escapeCardHtml(href)}">${escapeCardHtml(string("sectionCtaLabel"))}</a>`
      : "";
  const words = title
    ? `<${tag} style="${fontCss(heading, "title")}">${titleHtml(title, heading2, value.sectionTitleWords)}</${tag}>`
    : "";
  // The card's heading slot stands for its title (a logo for the words).
  const headingSlot = slotMarkup(value.sectionHeadingSlot);
  const { before, after, titleMarkup } = slotAround(
    slotPlaceOf(value.sectionSlot),
    slot,
    headingSlot || words
  );
  return `<article class="stage-card-content"${alignAt(value)} style="${surface}">${sheets}${background}${before}<div class="stage-card-copy">${titleMarkup}${body ? `<p style="${fontCss(bodyFont, "body")}">${escapeCardHtml(body)}</p>` : ""}${button}</div>${after}</article>`;
}
export function stageCardMarkup(
  component: FramerComponent
): StageCards | undefined {
  if (!isStageMenu(component.url)) {
    return;
  }
  const front = markup(component.props.frontCard, true);
  const { links } = component.props;
  const items = Array.isArray(links) ? links.map((row) => markup(row)) : [];
  const slots: Record<string, string> = {};
  for (const [key, where] of Object.entries(STAGE_SLOT_KEYS)) {
    const html = slotMarkup(component.props[key], MENU_BOX);
    if (html) {
      slots[where] = html;
    }
  }
  const hasSlots = Object.keys(slots).length > 0;
  if (!(front || items.some(Boolean) || hasSlots)) {
    return;
  }
  return hasSlots ? { front, items, slots } : { front, items };
}
