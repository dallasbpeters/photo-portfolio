import { type FontId, findFont, isStaticFont } from "../../config/theme";
import { loadFontStylesheet } from "./fontStylesheets";

/**
 * Dynamic imports rather than top-level ones: Vite splits each font's CSS into
 * its own chunk, so a visitor downloads only the family the site actually uses
 * instead of all of them.
 */
const VARIABLE_LOADERS: Partial<Record<FontId, () => Promise<unknown>>> = {
  "climate-crisis": () =>
    import("@fontsource-variable/climate-crisis/index.css"),
  "cormorant-garamond": () =>
    import("@fontsource-variable/cormorant-garamond/index.css"),
  "crimson-pro": () =>
    Promise.all([
      import("@fontsource-variable/crimson-pro/index.css"),
      import("@fontsource-variable/crimson-pro/wght-italic.css"),
    ]),
  "dm-sans": () =>
    Promise.all([
      import("@fontsource-variable/dm-sans/index.css"),
      import("@fontsource-variable/dm-sans/wght-italic.css"),
    ]),
  "eb-garamond": () =>
    Promise.all([
      import("@fontsource-variable/eb-garamond/index.css"),
      import("@fontsource-variable/eb-garamond/wght-italic.css"),
    ]),
  "familjen-grotesk": () =>
    Promise.all([
      import("@fontsource-variable/familjen-grotesk/index.css"),
      import("@fontsource-variable/familjen-grotesk/wght-italic.css"),
    ]),
  figtree: () => import("@fontsource-variable/figtree/index.css"),
  fraunces: () => import("@fontsource-variable/fraunces/index.css"),
  geist: () => import("@fontsource-variable/geist/index.css"),
  "hanken-grotesk": () =>
    Promise.all([
      import("@fontsource-variable/hanken-grotesk/index.css"),
      import("@fontsource-variable/hanken-grotesk/wght-italic.css"),
    ]),
  "ibm-plex-sans": () =>
    Promise.all([
      import("@fontsource-variable/ibm-plex-sans/index.css"),
      import("@fontsource-variable/ibm-plex-sans/wght-italic.css"),
    ]),
  "inclusive-sans": () =>
    Promise.all([
      import("@fontsource-variable/inclusive-sans/index.css"),
      import("@fontsource-variable/inclusive-sans/wght-italic.css"),
    ]),
  // The text faces load their italic too: they set whole documents, where an
  // emphasised phrase drawn as slanted roman is the first thing that looks off.
  "instrument-sans": () =>
    Promise.all([
      import("@fontsource-variable/instrument-sans/index.css"),
      import("@fontsource-variable/instrument-sans/wght-italic.css"),
    ]),
  inter: () => import("@fontsource-variable/inter/index.css"),
  "inter-tight": () =>
    Promise.all([
      import("@fontsource-variable/inter-tight/index.css"),
      import("@fontsource-variable/inter-tight/wght-italic.css"),
    ]),
  "libre-franklin": () =>
    Promise.all([
      import("@fontsource-variable/libre-franklin/index.css"),
      import("@fontsource-variable/libre-franklin/wght-italic.css"),
    ]),
  literata: () =>
    Promise.all([
      import("@fontsource-variable/literata/index.css"),
      import("@fontsource-variable/literata/wght-italic.css"),
    ]),
  manrope: () => import("@fontsource-variable/manrope/index.css"),
  mulish: () => import("@fontsource-variable/mulish/index.css"),
  newsreader: () =>
    Promise.all([
      import("@fontsource-variable/newsreader/index.css"),
      import("@fontsource-variable/newsreader/wght-italic.css"),
    ]),
  onest: () => import("@fontsource-variable/onest/index.css"),
  "playfair-display": () =>
    import("@fontsource-variable/playfair-display/index.css"),
  "plus-jakarta-sans": () =>
    import("@fontsource-variable/plus-jakarta-sans/index.css"),
  "public-sans": () =>
    Promise.all([
      import("@fontsource-variable/public-sans/index.css"),
      import("@fontsource-variable/public-sans/wght-italic.css"),
    ]),
  "schibsted-grotesk": () =>
    Promise.all([
      import("@fontsource-variable/schibsted-grotesk/index.css"),
      import("@fontsource-variable/schibsted-grotesk/wght-italic.css"),
    ]),
  "source-serif-4": () =>
    Promise.all([
      import("@fontsource-variable/source-serif-4/index.css"),
      import("@fontsource-variable/source-serif-4/wght-italic.css"),
    ]),
  "space-grotesk": () => import("@fontsource-variable/space-grotesk/index.css"),
};

const loadStatic = async (id: FontId): Promise<unknown> => {
  const font = findFont(id);
  const cuts = font?.cuts ?? [];
  const { STATIC_ITALICS, STATIC_STYLESHEETS } = await import(
    "./staticFontSheets"
  );
  const loads: Promise<unknown>[] = [];
  for (const weight of cuts) {
    loads.push(
      STATIC_STYLESHEETS[`/node_modules/@fontsource/${id}/${weight}.css`]?.() ??
        Promise.resolve()
    );
    if (font?.italic) {
      loads.push(
        STATIC_ITALICS[
          `/node_modules/@fontsource/${id}/${weight}-italic.css`
        ]?.() ?? Promise.resolve()
      );
    }
  }
  return Promise.all(loads);
};

const loaded = new Map<FontId, Promise<void>>();

const loadStyles = async (id: FontId): Promise<void> => {
  try {
    const font = findFont(id);
    if (id === "exposure") {
      if (!(await loadFontStylesheet("/fonts/exposure.css", false))) {
        throw new Error("Could not load Exposure");
      }
    } else if (font && isStaticFont(font)) {
      await loadStatic(id);
    } else {
      await VARIABLE_LOADERS[id]?.();
    }
  } catch {
    // Failed loads keep the system fallback and can be retried later.
    loaded.delete(id);
  }
};

/** Concurrent callers wait on the same CSS import, including text measurement. */
export const loadFont = (id: FontId): Promise<void> => {
  const previous = loaded.get(id);
  if (previous) {
    return previous;
  }
  const loading = loadStyles(id);
  loaded.set(id, loading);
  return loading;
};

const faces = new Map<string, Promise<void>>();

/** The cut nearest `weight` among a static family's weights. */
const nearestCut = (cuts: readonly number[], weight: number): number =>
  cuts.reduce(
    (best, cut) =>
      Math.abs(cut - weight) < Math.abs(best - weight) ? cut : best,
    cuts[0] ?? weight
  );

const loadOneCut = async (id: FontId, cut: number): Promise<void> => {
  try {
    const { STATIC_STYLESHEETS } = await import("./staticFontSheets");
    await STATIC_STYLESHEETS[`/node_modules/@fontsource/${id}/${cut}.css`]?.();
  } catch {
    faces.delete(`${id}:${cut}`);
  }
};

/**
 * One weight of a family, enough to draw its name in a list. A static
 * family is a stylesheet per weight (and per italic): loading the whole of
 * it for every name in a picker was hundreds of requests. A variable
 * family is one file for every weight, so it loads as loadFont does.
 */
export const loadFontFace = (id: FontId, weight = 400): Promise<void> => {
  const font = findFont(id);
  if (!(font && isStaticFont(font))) {
    return loadFont(id);
  }
  if (loaded.has(id)) {
    return loaded.get(id) as Promise<void>;
  }
  const cut = nearestCut(font.cuts ?? [], weight);
  const key = `${id}:${cut}`;
  const previous = faces.get(key);
  if (previous) {
    return previous;
  }
  const loading = loadOneCut(id, cut);
  faces.set(key, loading);
  return loading;
};
