import type { BrandKitDoc } from "./brandKit.js";
import { type ComponentSource, componentSource } from "./componentSource.js";
import { type IconLookup, withIconDrawings } from "./componentSourceParts.js";
import { styleSample } from "./conceptDefaults.js";
import type { ConceptStyle } from "./conceptStyle.js";
import {
  adobeFontCss,
  fontshareFontCss,
  googleFontCss,
  parseFontRef,
} from "./fontRef.js";
import { jsxToHtml } from "./jsxToHtml.js";
import { darkGroundFor } from "./previewGround.js";
import type { ReviewConceptElement } from "./reviewConcept.js";

/**
 * A kit's component styles drawn once each, as the docs draw them: the
 * React and CSS a kit's Copy button gives, the preview as plain HTML, and
 * the ground it sits on. Shared by the docs feed (api/_lib/componentDocs.ts)
 * and the kit editor's accessibility scan, so the scan in the app measures
 * exactly what the docs publish.
 */

export interface ComponentPreview {
  /** The stylesheet for the brand typeface it uses, if any. */
  font: string | null;
  /** The preview as plain HTML, for an accessibility scan. */
  html: string;
  id: string;
  kind: string;
  name: string;
  previewBackground?: string;
  source: ComponentSource;
}

/** The stylesheet that serves an element's brand typeface, if it has one. */
const fontCssOf = (element: ReviewConceptElement): string | null => {
  const ref =
    element.fontFamily === "brand" ? parseFontRef(element.fontRef) : null;
  if (ref?.source === "google") {
    return googleFontCss(ref.family);
  }
  if (ref?.source === "fontshare" && ref.slug) {
    return fontshareFontCss(ref.slug);
  }
  if (ref?.source === "adobe" && ref.kitId) {
    return adobeFontCss(ref.kitId);
  }
  return null;
};

/** The navbar a clear link is placed in, whose surface it is drawn on. */
const navbarOf = (style: ConceptStyle, styles: ConceptStyle[]) =>
  styles.find(
    (candidate) =>
      candidate.kind === "navbar" &&
      Object.values(candidate.look.contents ?? {}).some((slot) =>
        slot.elements.some((child) => child.styleId === style.id)
      )
  );

export const componentPreviews = (
  styles: ConceptStyle[],
  /** The kit as it resolves: palette, type and its component styles. */
  brand: BrandKitDoc,
  iconDrawing: IconLookup
): ComponentPreview[] => {
  // Two styles of one kind and name would share a class; the later one is
  // numbered.
  const classes = new Set<string>();
  return styles.map((style) => {
    // A table's tag, chip and button columns in the kit's own styles.
    const sample = withIconDrawings(styleSample(style, brand), iconDrawing);
    let { name } = style;
    let source = componentSource(sample, name);
    for (let n = 2; classes.has(source.className); n += 1) {
      name = `${style.name} ${n}`;
      source = componentSource(sample, name);
    }
    classes.add(source.className);
    // Show transparent links on their authored navbar surface, including
    // inverse links whose intended background is supplied by the parent.
    const navbar =
      style.kind === "link" && sample.background === "transparent"
        ? navbarOf(style, styles)
        : undefined;
    // A clear style with light text is drawn on the kit's darkest color, so
    // the preview shows it and the scan measures it there.
    const previewBackground =
      (navbar && styleSample(navbar, brand).background) ||
      darkGroundFor(sample, brand.palette);
    return {
      font: fontCssOf(sample),
      html: jsxToHtml(source.preview),
      id: style.id,
      kind: style.kind,
      name,
      ...(previewBackground ? { previewBackground } : {}),
      source,
    };
  });
};
