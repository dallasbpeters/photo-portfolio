import { ICON_COMPONENTS } from "../../cms/iconMap.js";
import { componentPreviews } from "../../config/componentPreview.js";
import type { ComponentSource } from "../../config/componentSource.js";
import type { ConceptIconSvg } from "../../config/conceptIcon.js";
import { docsSlugOf } from "../../config/docsSite.js";
import {
  fontRefCss,
  fontRefStack,
  parseFontRef,
} from "../../config/fontRef.js";
import type { KitMotion } from "../../config/kitMotion.js";
import type { KitShadows } from "../../config/kitShadows.js";
import { refreshPalettePaints } from "../../config/paletteBinding.js";
import {
  namePaletteVars,
  paletteExportNames,
} from "../../config/paletteNames.js";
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
  /** The palette by name: each colour's variable, as the components use it. */
  palette: { name: string; role: string; value: string; variable: string }[];
  /** The kit's shadow color and named shadows (config/kitShadows.ts). */
  shadows: KitShadows | null;
  /** The page's file name: the kit's name in lower-case words. */
  slug: string;
  /** The kit's spacing steps in px, smallest first (config/typeScale.ts). */
  spacing: number[];
  /**
   * The kit's typefaces by role (headline, body…): an app built on the kit
   * sets its own text in them. `css` loads the family; `stack` sets it.
   */
  typefaces: {
    css: string | null;
    family: string;
    name: string;
    role: string;
    stack: string;
    weights: number[];
  }[];
  updatedAt: string;
}

const slugOf = docsSlugOf;
/** A logo file that is vector, by its address. */
const SVG_FILE = /\.svg(?:$|[?#])/i;

/** The site's icon set, by name: what the app draws a named icon with. */
const iconDrawing = (name: string): ConceptIconSvg | undefined =>
  ICON_COMPONENTS[name] as unknown as ConceptIconSvg | undefined;

export const componentDocs = async (
  sql: ReturnType<typeof getSql>
): Promise<ComponentDocsKit[]> => {
  const kits = await loadKits(sql);
  const taken = new Set<string>();
  // A kit following another's components gets its own page, drawn in its
  // colors; a sub-brand merely inheriting its parent's doesn't.
  // Each kit color in a style is saved as var(--kit-<id>, <hex then>): the
  // hex is set to the palette's color now, so a palette change reaches every
  // app reading this feed (the Pretext demo) and not only the editor.
  const ownOrLinked = (kit: (typeof kits)[number]) =>
    kit.doc.componentStyles.length > 0 || kit.doc.componentsFrom
      ? refreshPalettePaints(
          kit.resolvedDoc.componentStyles,
          kit.resolvedDoc.palette
        )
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
      const previews = componentPreviews(
        ownOrLinked(kit),
        kit.resolvedDoc,
        iconDrawing
      );
      const fonts = new Set(
        previews.flatMap(({ font }) => (font ? [font] : []))
      );
      // The palette's variables under the colours' names (--kit-ink), not
      // their ids, so an app's own CSS can name them.
      const colorNames = paletteExportNames(kit.resolvedDoc.palette);
      const components = namePaletteVars(
        previews.map(({ font: _font, ...component }) => component),
        colorNames
      );
      return {
        components,
        fonts: [...fonts],
        logos: kit.resolvedDoc.logos
          .filter((logo) => SVG_FILE.test(logo.url))
          .map(({ label, url }) => ({ label, url })),
        // Pages only: the docs play each one in a frame, and a frame can't
        // play a Rive file.
        motion: kit.resolvedDoc.motion.filter((m) => !m.rive),
        name: kit.name,
        palette: kit.resolvedDoc.palette.map((entry, i) => ({
          name: entry.name,
          role: entry.role,
          value: entry.value,
          variable: `--kit-${[...colorNames.values()][i]}`,
        })),
        shadows: kit.resolvedDoc.shadows,
        slug,
        spacing: kit.resolvedDoc.typeScale?.spacing ?? [],
        typefaces: kit.resolvedDoc.typefaces.flatMap((face) => {
          const ref = parseFontRef(face.ref);
          return ref
            ? [
                {
                  css: fontRefCss(ref),
                  family: ref.family,
                  name: face.name,
                  role: face.role,
                  stack: fontRefStack(ref),
                  weights: face.weights,
                },
              ]
            : [];
        }),
        updatedAt: kit.updatedAt,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
};
