import type paper from "paper";
import { parseFontRef } from "../../../config/fontRef.js";
import { outlineFontFile } from "../studio/generators/vectorType";
import { tagLetterSpacing } from "./letterSpacing";

/**
 * Fonts through a saved SVG.
 *
 * Each <text> carries the font it was set in as `data-font-ref` (a font ref
 * or a bundled family name), so reopening the file finds the same face. On
 * save the faces are also packed into the file as @font-face rules: the
 * board shows an SVG as a picture, and a picture can only use fonts that
 * are inside it.
 */

const SVG_NS = "http://www.w3.org/2000/svg";
export const FONT_REF_ATTR = "data-font-ref";
const STYLE_ID = "svgedit-fonts";
const WEIGHT_WORDS: Record<string, number> = { bold: 700, normal: 400 };

/** The font refs of a file's <text> elements, in document order. */
export const textFontRefs = (svg: string): (string | null)[] => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  return Array.from(doc.querySelectorAll("text")).map((text) =>
    text.getAttribute(FONT_REF_ATTR)
  );
};

/**
 * Each exported <text>, in order, marked with its font ref, and its letter
 * spacing written out (letterSpacing.ts).
 */
export const tagTextFonts = (element: Element, texts: paper.PointText[]) => {
  Array.from(element.querySelectorAll("text")).forEach((node, i) => {
    const ref = texts[i]?.data?.fontRef;
    if (typeof ref === "string" && ref) {
      node.setAttribute(FONT_REF_ATTR, ref);
    }
  });
  tagLetterSpacing(element, texts);
};

const weightOf = (text: Element): number => {
  const raw = text.closest("[font-weight]")?.getAttribute("font-weight") ?? "";
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : (WEIGHT_WORDS[raw] ?? 400);
};

const toBase64 = (bytes: ArrayBuffer): string => {
  let binary = "";
  const view = new Uint8Array(bytes);
  for (let i = 0; i < view.length; i += 0x80_00) {
    binary += String.fromCharCode(...view.subarray(i, i + 0x80_00));
  }
  return btoa(binary);
};

/** The file's kind, from its first bytes, for the @font-face format. */
const formatOf = (bytes: ArrayBuffer): { format: string; mime: string } => {
  const tag = String.fromCharCode(...new Uint8Array(bytes.slice(0, 4)));
  if (tag === "wOF2") {
    return { format: "woff2", mime: "font/woff2" };
  }
  if (tag === "wOFF") {
    return { format: "woff", mime: "font/woff" };
  }
  if (tag === "OTTO") {
    return { format: "opentype", mime: "font/otf" };
  }
  return { format: "truetype", mime: "font/ttf" };
};

/**
 * The file with every tagged text's face packed in. A face that can't be
 * read is left out, and that text falls back as it did before.
 */
export const embedTextFonts = async (svg: string): Promise<string> => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = doc.documentElement;
  if (doc.querySelector("parsererror")) {
    return svg;
  }
  const faces = new Map<
    string,
    { family: string; ref: string; weight: number }
  >();
  for (const text of Array.from(
    root.querySelectorAll(`text[${FONT_REF_ATTR}]`)
  )) {
    const ref = text.getAttribute(FONT_REF_ATTR) ?? "";
    const weight = weightOf(text);
    const family = parseFontRef(ref)?.family ?? ref;
    faces.set(`${ref}|${weight}`, { family, ref, weight });
  }
  doc.getElementById(STYLE_ID)?.remove();
  if (faces.size === 0) {
    return new XMLSerializer().serializeToString(doc);
  }
  const rules = (
    await Promise.all(
      [...faces.values()].map(async ({ family, ref, weight }) => {
        const bytes = await outlineFontFile(ref, weight);
        if (!bytes) {
          return "";
        }
        const { format, mime } = formatOf(bytes);
        return `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:${mime};base64,${toBase64(bytes)}) format("${format}");}`;
      })
    )
  ).filter(Boolean);
  if (rules.length > 0) {
    const style = doc.createElementNS(SVG_NS, "style");
    style.setAttribute("id", STYLE_ID);
    style.textContent = rules.join("\n");
    let defs = Array.from(root.children).find((c) => c.localName === "defs");
    if (!defs) {
      defs = doc.createElementNS(SVG_NS, "defs");
      root.prepend(defs);
    }
    defs.prepend(style);
  }
  return new XMLSerializer().serializeToString(doc);
};
