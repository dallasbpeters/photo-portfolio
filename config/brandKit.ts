/**
 * What a brand kit holds, and how much of it.
 *
 * Shared by the endpoint that enforces these and the panel that has to say so
 * before anything is saved — the reasoning config/elements.ts states outright: a
 * limit only the server knows about is a limit the person hits by surprise.
 *
 * A kit is a governing document, not a moodboard. The bounds below are chosen so
 * that every part of it can be shown at once and checked against in one pass; a
 * "palette" of eighty colors constrains nothing, and eighty on-brand references
 * are a board that has been filed in the wrong place.
 *
 * Dependency-free and free of browser and Node globals, like every module here.
 */

import { describePalette } from "./colorWords.js";
import { type ConceptStyle, cleanConceptStyles } from "./conceptStyle.js";
import { isAdobeKitId, isFontFamilyName, isFontRef } from "./fontRef.js";
import { cleanGuidePages, type GuidePage } from "./guidePages.js";
import { cleanGuidePosts, type GuidePost } from "./guideSocialPosts.js";
import { cleanKitShaders, type KitShader } from "./kitShaders.js";
import { type KitShadows, sanitizeKitShadows } from "./kitShadows.js";
import { PALETTE_ID } from "./paletteBinding.js";
import { type SiteScan, sanitizeScans, sanitizeWebsites } from "./siteScan.js";
import { TYPEFACE_ID, typefaceIds } from "./typefaceBinding.js";
import { sanitizeTypeScale, type TypeScale } from "./typeScale.js";

/** Six-digit hex, the one color notation this app writes and reads. */
export const HEX = /^#[0-9a-f]{6}$/i;

export const MAX_PALETTE = 24;
export const MAX_TYPEFACES = 8;
export const MAX_LOGOS = 8;

/** The same handful an element allows, and for the same reason. */
export const MAX_ONBRAND = 24;
export const MAX_OFFBRAND = 24;

export const MAX_KIT_NAME = 120;

/**
 * Matching MAX_ELEMENT_DESCRIPTION, and for the same reason: voice travels into
 * the prompt, so it is the kit's substance rather than a note about it.
 */
export const MAX_VOICE = 2000;

export const MAX_RULE_TEXT = 300;

export interface LightnessRamp {
  c: number;
  h: number;
  /** Lightness of the group's last swatch; paired with `min` as endpoints. */
  max: number;
  /** Lightness of the group's first swatch; these endpoints may be reversed. */
  min: number;
}

function readLightnessRamp(value: unknown): LightnessRamp | undefined {
  if (!value || typeof value !== "object") {
    return;
  }
  const { min, max, h, c } = value as Partial<LightnessRamp>;
  if (
    typeof min !== "number" ||
    !(min >= 0 && min <= 1) ||
    typeof max !== "number" ||
    !(max >= 0 && max <= 1) ||
    typeof h !== "number" ||
    !Number.isFinite(h) ||
    typeof c !== "number" ||
    !(c >= 0 && c <= 0.4)
  ) {
    return;
  }
  return { c, h: ((h % 360) + 360) % 360, max, min };
}

export interface PaletteEntry {
  group?: string;
  id?: string;
  name: string;
  ramp?: LightnessRamp;
  /** Semantic role used by the guide; unknown legacy values remain readable. */
  role: string;
  /** Lower-cased six-digit hex. Anything else is dropped, never stored. */
  value: string;
}

/**
 * A typeface entered by name only, as a Google family: that's where nearly
 * every typed name lives (DM Sans, Geist Mono, Inter), and a ref is what lets
 * the guide, boards and the frame editor load it. A name Google doesn't have
 * simply doesn't load, as before.
 */
const typedRef = (name: string): string | null =>
  isFontFamilyName(name) ? `g:${name}` : null;

export interface TypefaceEntry {
  /** Stable: what components tie their typeface to (typefaceBinding.ts). */
  id?: string;
  name: string;
  /**
   * Where the face loads from (config/fontRef.ts): a Google family or one in
   * the kit's Adobe Fonts project. Null for a name typed in by hand, which a
   * board can't set text in.
   */
  ref: string | null;
  role: string;
  weights: number[];
}

export interface LogoEntry {
  /** Minimum clear space as a fraction of the logo's own width. */
  clearSpace: number;
  /**
   * A canvas component this logo is drawn from: saving the component draws
   * it again and puts the new picture here (src/boards/components/logoSync.ts).
   */
  componentId?: string;
  label: string;
  /** Below this width the mark stops being legible. In pixels. */
  minWidth: number;
  rules: string;
  /** Ours, adopted into blob storage before the version was written. */
  url: string;
}

/**
 * The grade a brand is finished in.
 *
 * A *reference* to one of the editor's looks rather than the look itself: the
 * catalogue lives in src/editor/presets.ts with 72 entries and their edit
 * payloads, and this module is dependency-free by design — see the note at the
 * top of the file. So the id is validated for shape here and resolved against
 * the real catalogue by whoever has it.
 *
 * Which means an unknown id is possible in stored data, and both readers treat
 * it the same way: no look. That is the right failure — a brand whose grade
 * cannot be found should render ungraded rather than guess.
 */
export interface LookRef {
  id: string;
  /** 0–1. How much of the look to apply, as the editor's own slider means it. */
  strength: number;
}

/**
 * Something worth knowing about the brand that isn't a color or a file: a
 * decision, a note from a call, client feedback, a link to the source note.
 * Kept as dated plain text so it reads the same in the panel, on the canvas
 * and to Claude through the site connector.
 */
export interface BrandReference {
  body: string;
  /** ISO date (YYYY-MM-DD) it was written or decided, or "" when unknown. */
  date: string;
  id: string;
  /** Where it came from: an Obsidian note, an Almanac page, a URL, "call". */
  source: string;
  title: string;
}

export const MAX_REFERENCES = 60;
export const MAX_REFERENCE_BODY = 4000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface BrandKitDoc {
  /**
   * The brand's Adobe Fonts web project id, when its fonts are licensed there.
   * Families from it are listed on the kit's typefaces by ref.
   */
  adobeKitId: string | null;
  /** Manual order of the canvas components stored separately for this kit. */
  canvasComponentOrder: string[];
  /**
   * Buttons, badges, cards, tables… styled once here and followed by every
   * review concept that picks them (config/conceptStyle.ts).
   */
  componentStyles: ConceptStyle[];
  /** Another kit whose styles this one follows (kitComponentLink.ts). */
  componentsFrom: string | null;
  /** The guideline pages: frames on a board, shown live in the guide. */
  guidelinePages: GuidePage[];
  guidelines: string;
  /**
   * The collection that is this brand's image library: photography, product
   * shots, past work. A link rather than a copy, so the library is managed
   * where collections already are and every app sees the same pictures.
   */
  libraryCollectionId: string | null;
  logos: LogoEntry[];
  /** The grade, or null for none. */
  look: LookRef | null;
  /** Images that are explicitly off-brand — counter-examples, and the more
   * useful half. A model told what to avoid outperforms one told only what to
   * aim at, and a set of counter-examples is far more precise than a paragraph. */
  offBrand: string[];
  /** Images that are on-brand — what a generation should read like. */
  onBrand: string[];
  palette: PaletteEntry[];
  /**
   * Another kit whose palette this one follows while it has none of its own
   * (kitComponentLink.ts withLinkedPalette), as `componentsFrom` does for
   * component styles.
   */
  paletteFrom: string | null;
  references: BrandReference[];
  /**
   * What scanning the brand's websites found, one per site: components, type
   * scale, radii and spacing as the browser draws them (config/siteScan.ts).
   */
  scans: SiteScan[];
  /** Named shader stacks, placed on boards from the Brand panel. */
  shaders: KitShader[];
  /** The shadow color and named shadows (config/kitShadows.ts), or none. */
  shadows: KitShadows | null;
  socialPosts: GuidePost[];
  typefaces: TypefaceEntry[];
  /** Named text styles and spacing steps (config/typeScale.ts), or none. */
  typeScale: TypeScale | null;
  voice: string;
  /** The brand's live websites, scanned for its DESIGN.md components. */
  websites: string[];
}

export const EMPTY_KIT: BrandKitDoc = {
  adobeKitId: null,
  canvasComponentOrder: [],
  componentStyles: [],
  componentsFrom: null,
  guidelinePages: [],
  guidelines: "",
  libraryCollectionId: null,
  logos: [],
  look: null,
  offBrand: [],
  onBrand: [],
  palette: [],
  paletteFrom: null,
  references: [],
  scans: [],
  shaders: [],
  shadows: null,
  socialPosts: [],
  typefaces: [],
  typeScale: null,
  voice: "",
  websites: [],
};

export const isHexColor = (value: unknown): value is string =>
  typeof value === "string" && HEX.test(value.trim());

/**
 * A kit's palette, description and counter-examples, as prompt material.
 *
 * Written here rather than in the run path so the panel can show exactly what a
 * wired kit will contribute — a brand kit that silently shapes a generation in
 * ways nobody can read is the "guidelines nobody applies" problem in a new
 * costume.
 */
export const kitPromptText = (doc: BrandKitDoc): string => {
  const parts: string[] = [];
  if (doc.palette.length > 0) {
    /*
     * Described, not listed as hex.
     *
     * `using only these colors: #2e84f5, #ffcd75` went into prompts verbatim and
     * the models that letter well drew the hex codes across the picture — a
     * prompt is a description, and a hex triplet is a string of characters
     * before it is a color. The exact values still reach `color_palette` on the
     * endpoints that take one, where they are a real constraint rather than
     * prose. See config/colorWords.ts.
     */
    const said = describePalette(doc.palette.map((entry) => entry.value));
    if (said) {
      parts.push(`a color palette of ${said}`);
    }
  }
  if (doc.voice.trim()) {
    parts.push(doc.voice.trim());
  }
  return parts.join(", ");
};

/**
 * A kit document, forced into shape.
 *
 * Here rather than in the endpoint because both sides need the same answer, for
 * the reason stated at the top of this file: a limit only the server knows about
 * is a limit the person hits by surprise. The panel runs this to show what will
 * be stored; the endpoint runs it because a client is not to be trusted about
 * length, count or notation.
 *
 * Everything is clamped rather than rejected. A kit is a governing document
 * someone is part-way through writing, and refusing the whole save because the
 * twenty-fifth color is one too many loses the other twenty-four. What cannot
 * be salvaged is dropped: a color that is not a six-digit hex has no meaning to
 * clamp toward.
 *
 * Image URLs are *not* validated here. They have to be ours — copied into blob
 * storage before the version is written, as patch 031 says — and only the server
 * can know that, so it is the server's job.
 */
const clampText = (value: unknown, max: number): string =>
  typeof value === "string"
    ? value.replace(/\0/g, "").trim().slice(0, max)
    : "";

const asArray = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : [];

const clampWeights = (value: unknown): number[] =>
  asArray(value)
    .map((w) => Number(w))
    .filter((w) => Number.isFinite(w) && w >= 1 && w <= 1000)
    .slice(0, 12);

/** Dated notes, clamped; an entry with neither a title nor a body is dropped. */
export const sanitizeReferences = (value: unknown): BrandReference[] =>
  asArray(value)
    .map((entry, i) => {
      const e = (entry ?? {}) as Record<string, unknown>;
      const date = clampText(e.date, 10);
      return {
        body: clampText(e.body, MAX_REFERENCE_BODY),
        date: ISO_DATE.test(date) ? date : "",
        id: clampText(e.id, 40) || `ref-${i + 1}`,
        source: clampText(e.source, MAX_RULE_TEXT),
        title: clampText(e.title, MAX_KIT_NAME),
      };
    })
    .filter((entry) => entry.title !== "" || entry.body !== "")
    .slice(0, MAX_REFERENCES);

export const sanitizeKitDoc = (input: unknown): BrandKitDoc => {
  const raw = (input ?? {}) as Record<string, unknown>;
  return {
    adobeKitId: isAdobeKitId(raw.adobeKitId) ? raw.adobeKitId : null,
    canvasComponentOrder: asArray(raw.canvasComponentOrder)
      .filter((id): id is string => typeof id === "string" && UUID.test(id))
      .map((id) => id.toLowerCase())
      .slice(0, 1000),
    componentStyles: cleanConceptStyles(raw.componentStyles),
    componentsFrom:
      typeof raw.componentsFrom === "string" && UUID.test(raw.componentsFrom)
        ? raw.componentsFrom.toLowerCase()
        : null,
    guidelinePages: cleanGuidePages(raw.guidelinePages),
    guidelines: clampText(raw.guidelines, 16_000),
    libraryCollectionId:
      typeof raw.libraryCollectionId === "string" &&
      UUID.test(raw.libraryCollectionId)
        ? raw.libraryCollectionId.toLowerCase()
        : null,
    logos: asArray(raw.logos)
      .map((entry) => {
        const e = (entry ?? {}) as Record<string, unknown>;
        return {
          /* A fraction of the logo's own width, so it means the same at any
             size. Bounded at 4 because eight logo-widths of air is not clear
             space, it is a mistake. */
          clearSpace: Math.min(Math.max(Number(e.clearSpace) || 0, 0), 4),
          ...(typeof e.componentId === "string" && UUID.test(e.componentId)
            ? { componentId: e.componentId.toLowerCase() }
            : {}),
          label: clampText(e.label, MAX_KIT_NAME),
          minWidth: Math.min(Math.max(Number(e.minWidth) || 0, 0), 4096),
          rules: clampText(e.rules, MAX_RULE_TEXT),
          url: typeof e.url === "string" ? e.url : "",
        };
      })
      .filter((entry) => entry.url !== "")
      .slice(0, MAX_LOGOS),
    look: (() => {
      const look = (raw.look ?? null) as Record<string, unknown> | null;
      const id = typeof look?.id === "string" ? look.id.trim() : "";
      if (!id) {
        return null;
      }
      const strength = Number(look?.strength);
      return {
        id,
        /* Defaults to full rather than none: a look chosen and stored with a
           missing strength was chosen to be seen. */
        strength: Number.isFinite(strength)
          ? Math.min(Math.max(strength, 0), 1)
          : 1,
      };
    })(),
    offBrand: asArray(raw.offBrand)
      .filter((url): url is string => typeof url === "string" && url !== "")
      .slice(0, MAX_OFFBRAND),
    onBrand: asArray(raw.onBrand)
      .filter((url): url is string => typeof url === "string" && url !== "")
      .slice(0, MAX_ONBRAND),
    palette: asArray(raw.palette)
      .map((entry) => {
        const e = (entry ?? {}) as Record<string, unknown>;
        const ramp = clampText(e.group, MAX_KIT_NAME)
          ? readLightnessRamp(e.ramp)
          : undefined;
        return {
          ...(ramp ? { ramp } : {}),
          name: clampText(e.name, MAX_KIT_NAME),
          ...(clampText(e.group, MAX_KIT_NAME)
            ? { group: clampText(e.group, MAX_KIT_NAME) }
            : {}),
          ...(typeof e.id === "string" && PALETTE_ID.test(e.id)
            ? { id: e.id }
            : {}),
          role: clampText(e.role, MAX_KIT_NAME),
          value:
            typeof e.value === "string" ? e.value.trim().toLowerCase() : "",
        };
      })
      .filter((entry) => isHexColor(entry.value))
      .slice(0, MAX_PALETTE),
    paletteFrom:
      typeof raw.paletteFrom === "string" && UUID.test(raw.paletteFrom)
        ? raw.paletteFrom.toLowerCase()
        : null,
    references: sanitizeReferences(raw.references),
    scans: sanitizeScans(raw.scans),
    shaders: cleanKitShaders(raw.shaders),
    shadows: sanitizeKitShadows(raw.shadows),
    socialPosts: cleanGuidePosts(raw.socialPosts),
    typefaces: asArray(raw.typefaces)
      .map((entry) => {
        const e = (entry ?? {}) as Record<string, unknown>;
        const name = clampText(e.name, MAX_KIT_NAME);
        return {
          ...(typeof e.id === "string" && TYPEFACE_ID.test(e.id)
            ? { id: e.id }
            : {}),
          name,
          ref: isFontRef(e.ref) ? e.ref : typedRef(name),
          role: clampText(e.role, MAX_KIT_NAME),
          weights: clampWeights(e.weights),
        };
      })
      .filter((entry) => entry.name !== "")
      .slice(0, MAX_TYPEFACES)
      // Every typeface keeps an id from its first save on: it is what
      // components tie their face to.
      .map((entry, i, all) => ({ ...entry, id: typefaceIds(all)[i] })),
    typeScale: sanitizeTypeScale(raw.typeScale),
    voice: clampText(raw.voice, MAX_VOICE),
    websites: sanitizeWebsites(raw.websites),
  };
};

/**
 * A sub-brand's document, resolved against its parent.
 *
 * Part by part, not field by field. A sub-brand that states a palette replaces
 * its parent's wholesale rather than having its colors merged in — a palette
 * assembled from two brands is a palette nobody chose, and the whole point of a
 * kit is that somebody chose it.
 *
 * So each part is inherited only when the child leaves it empty, which is also
 * what makes the common case work: a sub-brand that overrides one accent color
 * and nothing else still carries the parent's voice, typefaces and grade.
 *
 * `voice` is the one text field, and an empty string is "not stated" rather than
 * "deliberately silent" — a sub-brand wanting no voice at all is not a case
 * worth a flag, and clearing the field to inherit again is what people expect.
 */
export const resolveKitDoc = (
  child: BrandKitDoc,
  parent: BrandKitDoc | null
): BrandKitDoc => {
  if (!parent) {
    return child;
  }
  return {
    adobeKitId: child.adobeKitId ?? parent.adobeKitId,
    canvasComponentOrder: child.canvasComponentOrder,
    componentStyles:
      child.componentStyles.length > 0
        ? child.componentStyles
        : parent.componentStyles,
    componentsFrom: child.componentsFrom ?? parent.componentsFrom,
    guidelinePages: child.guidelinePages,
    guidelines: child.guidelines.trim() ? child.guidelines : parent.guidelines,
    libraryCollectionId:
      child.libraryCollectionId ?? parent.libraryCollectionId,
    logos: child.logos.length > 0 ? child.logos : parent.logos,
    look: child.look ?? parent.look,
    offBrand: child.offBrand.length > 0 ? child.offBrand : parent.offBrand,
    onBrand: child.onBrand.length > 0 ? child.onBrand : parent.onBrand,
    palette: child.palette.length > 0 ? child.palette : parent.palette,
    paletteFrom: child.paletteFrom ?? parent.paletteFrom,
    references:
      child.references.length > 0 ? child.references : parent.references,
    scans: child.websites.length > 0 ? child.scans : parent.scans,
    shaders: child.shaders.length > 0 ? child.shaders : parent.shaders,
    shadows: child.shadows ?? parent.shadows,
    socialPosts: child.socialPosts,
    typefaces: child.typefaces.length > 0 ? child.typefaces : parent.typefaces,
    typeScale: child.typeScale ?? parent.typeScale,
    voice: child.voice.trim() ? child.voice : parent.voice,
    websites: child.websites.length > 0 ? child.websites : parent.websites,
  };
};

/** Which parts of a resolved document came from the parent rather than the
 *  child — so the panel can say so instead of appearing to have values the
 *  sub-brand does not actually hold. */
export const inheritedParts = (
  child: BrandKitDoc,
  parent: BrandKitDoc | null
): string[] => {
  if (!parent) {
    return [];
  }
  // Each part: whether the child leaves it to the parent, which has it.
  const lists = [
    ["palette", "palette"],
    ["typefaces", "typefaces"],
    ["logos", "logos"],
    ["shaders", "shaders"],
    ["references", "references"],
    ["componentStyles", "components"],
  ] as const;
  const fromParent: [string, boolean][] = [
    ...lists.map(([key, label]): [string, boolean] => [
      label,
      child[key].length === 0 && parent[key].length > 0,
    ]),
    ["type scale", !child.typeScale && Boolean(parent.typeScale)],
    ["shadows", !child.shadows && Boolean(parent.shadows)],
    ["look", !child.look && Boolean(parent.look)],
    ["voice", !child.voice.trim() && Boolean(parent.voice.trim())],
    [
      "library",
      !child.libraryCollectionId && Boolean(parent.libraryCollectionId),
    ],
  ];
  return fromParent
    .filter(([, inherited]) => inherited)
    .map(([label]) => label);
};

/**
 * The colors in a pasted stylesheet.
 *
 * Written because a brand's colors almost always already exist as CSS
 * somewhere — a tokens file, a theme block, a component's variables — and
 * retyping six hex codes into six fields is how one of them ends up wrong.
 *
 * Custom properties are read as *named* entries, because the name is the useful
 * half: `--brand-ink: #101a2b` knows both what the color is and what it is
 * for, which is exactly the pair a palette entry holds. Bare hexes elsewhere in
 * the snippet are taken too, unnamed, since a snippet is as likely to be a
 * fragment of a rule as a token block.
 *
 * Duplicates collapse on value, keeping the first name seen: a token file
 * usually states a color once and then aliases it, and the alias is the less
 * descriptive name.
 */
const CSS_CUSTOM_PROPERTY = /--([\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\b/g;
const CSS_BARE_HEX = /#[0-9a-fA-F]{6}\b/g;

/** `#abc` and `#abcd` mean the same color as their doubled form. */
const expandHex = (hex: string): string | null => {
  const body = hex.slice(1).toLowerCase();
  if (body.length === 3 || body.length === 4) {
    const rgb = body
      .slice(0, 3)
      .split("")
      .map((ch) => ch + ch)
      .join("");
    return `#${rgb}`;
  }
  if (body.length === 6 || body.length === 8) {
    return `#${body.slice(0, 6)}`;
  }
  return null;
};

export const paletteFromCss = (css: string): PaletteEntry[] => {
  const seen = new Map<string, PaletteEntry>();
  const add = (value: string | null, name: string) => {
    if (!(value && HEX.test(value)) || seen.has(value)) {
      return;
    }
    seen.set(value, { name, role: "", value });
  };
  for (const match of css.matchAll(CSS_CUSTOM_PROPERTY)) {
    add(expandHex(match[2] ?? ""), match[1] ?? "");
  }
  for (const match of css.matchAll(CSS_BARE_HEX)) {
    add(expandHex(match[0]), "");
  }
  return [...seen.values()].slice(0, MAX_PALETTE);
};
