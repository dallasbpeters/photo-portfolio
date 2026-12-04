import { renderToStaticMarkup } from "react-dom/server";
import { cleanSlot } from "../../../config/conceptSlots.js";
import {
  type FramerComponent,
  type FramerValue,
  isStageMenu,
} from "../../../config/framerComponent.js";
import { cleanKitShader } from "../../../config/kitShaders.js";
import { sectionHref } from "../../../config/pageSections.js";
import { cleanElement } from "../../../config/reviewConcept.js";
import {
  cleanSectionFont,
  type SectionFont,
} from "../../../config/sectionFont.js";
import { sectionShaderDocument } from "../../boards/pages/PageSectionShader";
import { Slot } from "./ConceptSlotsView";
import { ReviewConceptElementView } from "./ReviewConceptElementView";
export interface StageCards {
  front: string;
  items: string[];
}
const ENTITIES: Record<string, string> = {
  "'": "&#39;",
  '"': "&quot;",
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
};
const SPECIAL = /[&<>"']/g;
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
  textAlign: "text-align",
};
function fontCss(value?: SectionFont) {
  const styles: string[] = [];
  for (const [key, prop] of Object.entries(properties)) {
    const raw = value?.[key];
    if (raw === undefined || BREAKS_CSS.test(String(raw))) {
      continue;
    }
    const px =
      typeof raw === "number" && ["fontSize", "letterSpacing"].includes(key);
    styles.push(`${prop}:${raw}${px ? "px" : ""}`);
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
let conceptRules: string | undefined;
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
        if (rule.cssText.includes("concept")) {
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
/** A card's slot: its components drawn as static markup, the slot's layout kept. */
function slotMarkup(value: FramerValue | undefined) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return "";
  }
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
  return `<style>${conceptCss()}</style><div class="stage-card-slot">${html}</div>`;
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
    image = cardImage(string("sectionImage"));
  const shader = cleanKitShader(value.sectionShader),
    href = sectionHref(string("sectionCtaUrl"));
  const slot = slotMarkup(value.sectionSlot);
  if (!(title || body || shader || href || slot || (opening && image))) {
    return "";
  }
  const heading = cleanSectionFont(value.sectionTitleFont),
    bodyFont = cleanSectionFont(value.sectionBodyFont);
  const sheets = [
    ...new Set([heading?.fontStylesheet, bodyFont?.fontStylesheet]),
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
    [image, `color:${ink && !BREAKS_CSS.test(ink) ? ink : "#faf9f6"}`].join(";")
  );
  const button =
    href && string("sectionCtaLabel")
      ? `<a href="${escapeCardHtml(href)}">${escapeCardHtml(string("sectionCtaLabel"))}</a>`
      : "";
  return `<article class="stage-card-content" style="${surface}">${sheets}${background}<div class="stage-card-copy">${title ? `<${tag} style="${fontCss(heading)}">${escapeCardHtml(title)}</${tag}>` : ""}${body ? `<p style="${fontCss(bodyFont)}">${escapeCardHtml(body)}</p>` : ""}${button}</div>${slot}</article>`;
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
  return front || items.some(Boolean) ? { front, items } : undefined;
}
