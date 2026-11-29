import {
  type ComponentSource,
  componentSource,
} from "../../config/componentSource.js";
import { withIconDrawings } from "../../config/componentSourceParts.js";
import { styleSample } from "../../config/conceptDefaults.js";
import type { ConceptIconSvg } from "../../config/conceptIcon.js";
import { docsSlugOf } from "../../config/docsSite.js";
import {
  adobeFontCss,
  fontshareFontCss,
  googleFontCss,
  parseFontRef,
} from "../../config/fontRef.js";
import { jsxToHtml } from "../../config/jsxToHtml.js";
import type { KitMotion } from "../../config/kitMotion.js";
import type { KitShadows } from "../../config/kitShadows.js";
import { darkGroundFor } from "../../config/previewGround.js";
import type { ReviewConceptElement } from "../../config/reviewConcept.js";
import { ICON_COMPONENTS } from "../../src/cms/iconMap.js";
import { loadKits } from "./brandKitStore.js";
import type { getSql } from "./db.js";

/**
 * The docs site's feed: every brand kit that has component styles of its
 * own, each style as the React and CSS a kit's Copy button gives.
 *
 * Public, unlike the rest of `/api/brand-kits`, because it is what the
 * public docs publish (scripts/docs-components.mjs turns it into pages). It
 * carries the component styles and the kit's SVG logos (what an app built
 * on the kit draws its wordmark from) — not the kit's voice, notes or
 * references — and a kit without styles is not listed at all. Its motion
 * rides along too: links to pages that play the brand's animations.
 */

export interface ComponentDocsKit {
  components: {
    id: string;
    kind: string;
    previewBackground?: string;
    /** The preview as plain HTML, for the docs script's accessibility scan. */
    html: string;
    name: string;
    source: ComponentSource;
  }[];
  /** Stylesheets for the brand typefaces the components use. */
  fonts: string[];
  /** The kit's logos that are SVGs, by label, in the kit's order. */
  logos: { label: string; url: string }[];
  /** The kit's animations: pages that play them (config/kitMotion.ts). */
  motion: KitMotion[];
  name: string;
  /** The kit's shadow color and named shadows (config/kitShadows.ts). */
  shadows: KitShadows | null;
  /** The page's file name: the kit's name in lower-case words. */
  slug: string;
  /** The kit's spacing steps in px, smallest first (config/typeScale.ts). */
  spacing: number[];
  updatedAt: string;
}

const slugOf = docsSlugOf;
/** A logo file that is vector, by its address. */
const SVG_FILE = /\.svg(?:$|[?#])/i;

/** The site's icon set, by name: what the app draws a named icon with. */
const iconDrawing = (name: string): ConceptIconSvg | undefined =>
  ICON_COMPONENTS[name] as unknown as ConceptIconSvg | undefined;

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

export const componentDocs = async (
  sql: ReturnType<typeof getSql>
): Promise<ComponentDocsKit[]> => {
  const kits = await loadKits(sql);
  const taken = new Set<string>();
  // A kit following another's components gets its own page, drawn in its
  // colors; a sub-brand merely inheriting its parent's doesn't.
  const ownOrLinked = (kit: (typeof kits)[number]) =>
    kit.doc.componentStyles.length > 0 || kit.doc.componentsFrom
      ? kit.resolvedDoc.componentStyles
      : [];
  return kits
    .filter((kit) => ownOrLinked(kit).length > 0)
    .map((kit) => {
      // Two kits with one name still get a page each.
      let slug = slugOf(kit.name);
      while (taken.has(slug)) {
        slug = `${slug}-${kit.id.slice(0, 4)}`;
      }
      taken.add(slug);
      // Two styles of one kind and name would share a class; the later
      // one is numbered.
      const classes = new Set<string>();
      const fonts = new Set<string>();
      const components = ownOrLinked(kit).map((style) => {
        // A table's tag, chip and button columns in the kit's own styles.
        const sample = withIconDrawings(
          styleSample(style, kit.resolvedDoc),
          iconDrawing
        );
        const font = fontCssOf(sample);
        if (font) {
          fonts.add(font);
        }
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
            ? ownOrLinked(kit).find(
                (candidate) =>
                  candidate.kind === "navbar" &&
                  Object.values(candidate.look.contents ?? {}).some((slot) =>
                    slot.elements.some((child) => child.styleId === style.id)
                  )
              )
            : undefined;
        // A clear style with light text is drawn on the kit's darkest
        // color, so the preview shows it and the scan measures it there.
        const previewBackground =
          (navbar && styleSample(navbar, kit.resolvedDoc).background) ||
          darkGroundFor(sample, kit.resolvedDoc.palette);
        return {
          ...(previewBackground ? { previewBackground } : {}),
          html: jsxToHtml(source.preview),
          id: style.id,
          kind: style.kind,
          name,
          source,
        };
      });
      return {
        components,
        fonts: [...fonts],
        logos: kit.resolvedDoc.logos
          .filter((logo) => SVG_FILE.test(logo.url))
          .map(({ label, url }) => ({ label, url })),
        motion: kit.resolvedDoc.motion,
        name: kit.name,
        shadows: kit.resolvedDoc.shadows,
        slug,
        spacing: kit.resolvedDoc.typeScale?.spacing ?? [],
        updatedAt: kit.updatedAt,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
};
