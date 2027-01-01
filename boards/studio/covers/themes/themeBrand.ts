import { useEffect, useMemo, useState } from "react";
import type { BrandKitDoc } from "../../../../config/brandKit";
import type { CoverColors } from "../../../../config/coverScene";
import { facesOf } from "../../../../config/designMd";
import { fontRefStack, parseFontRef } from "../../../../config/fontRef";
import { logoUrlFor } from "../../../../config/logoSet";
import { loadFontRefReady } from "../../../../theme/remoteFonts";
import type { Measure } from "./fitWords";
import { lightOf } from "./themeColors";
import type { ThemeAsk } from "./themeSheet";

/**
 * What a theme takes from the brand: its type, its colors, its logos, and how
 * wide its letters are. A theme holds none of these itself.
 */

export type ThemeBrand = Pick<
  ThemeAsk,
  "colors" | "faces" | "ink" | "logo" | "measure" | "name" | "paper"
>;

const MONO = /mono|code|typewriter/i;
const HEX = /^#[0-9a-f]{6}$/i;
/** For a brand with no face of its own for a part. */
const USUAL: ThemeAsk["faces"] = {
  body: "g:Geist",
  headline: "g:Literata",
  mono: "g:Space Mono",
};
/** Every weight the themes set words in. */
const WEIGHTS = [300, 400, 500, 600, 700, 800];

const facesIn = (doc: BrandKitDoc | null): ThemeAsk["faces"] => {
  const all = (doc?.typefaces ?? []).filter((face) => face.ref);
  const mono = all.find((f) => MONO.test(f.role) || MONO.test(f.name));
  const { body, headline } = facesOf(all.filter((f) => f !== mono));
  return {
    body: body?.ref ?? USUAL.body,
    headline: headline?.ref ?? USUAL.headline,
    mono: mono?.ref ?? USUAL.mono,
  };
};

/** The brand's lightest and darkest, where they are light and dark enough. */
const groundsIn = (doc: BrandKitDoc | null): { ink: string; paper: string } => {
  const all = (doc?.palette ?? [])
    .map((entry) => entry.value.toLowerCase())
    .filter((hex) => HEX.test(hex))
    .sort((a, b) => lightOf(a) - lightOf(b));
  const [ink = "#111111"] = all;
  const paper = all.at(-1) ?? "#ffffff";
  return {
    ink: lightOf(ink) < 0.05 ? ink : "#111111",
    paper: lightOf(paper) > 0.8 ? paper : "#ffffff",
  };
};

const cssFamily = (ref: string | null): string => {
  const parsed = parseFontRef(ref);
  return parsed ? fontRefStack(parsed) : "sans-serif";
};

/** Measuring in the real faces, each line once. */
const measurer = (): Measure => {
  const ctx = document.createElement("canvas").getContext("2d");
  const known = new Map<string, number>();
  return (line, { ref, tracking, weight }) => {
    const key = `${ref}|${weight}|${line}`;
    let wide = known.get(key);
    if (wide === undefined) {
      if (ctx) {
        ctx.font = `${weight} 100px ${cssFamily(ref)}`;
      }
      // With no canvas to measure on, a middling letter's width.
      wide = ctx ? ctx.measureText(line).width / 100 : line.length * 0.55;
      known.set(key, wide);
    }
    return wide + line.length * tracking;
  };
};

/** True once every face is here to be measured and drawn with. */
const useFacesReady = (faces: ThemeAsk["faces"], wanted: boolean): boolean => {
  const key = Object.values(faces).join("|");
  const [ready, setReady] = useState<string | null>(null);
  useEffect(() => {
    if (!wanted) {
      return;
    }
    let live = true;
    const load = async (ref: string) => {
      await loadFontRefReady(ref);
      await Promise.all(
        WEIGHTS.map((weight) =>
          document.fonts?.load(`${weight} 32px ${cssFamily(ref)}`)
        )
      );
    };
    void Promise.allSettled(key.split("|").map(load)).then(() => {
      if (live) {
        setReady(key);
      }
    });
    return () => {
      live = false;
    };
  }, [key, wanted]);
  return ready === key;
};

const shapeOf = (url: string): Promise<number> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () =>
      resolve(img.naturalWidth / Math.max(1, img.naturalHeight) || 1);
    img.onerror = reject;
    img.src = url;
  });

type Logos = ThemeAsk["logo"];
const NO_LOGOS: Logos = { dark: null, light: null };

/** The brand's logo for each ground, once its shape is known. */
const useLogos = (doc: BrandKitDoc | null, wanted: boolean): Logos => {
  const light = doc ? logoUrlFor(doc.logos, "light") : null;
  const dark = doc ? logoUrlFor(doc.logos, "dark") : null;
  const [logos, setLogos] = useState<Logos>(NO_LOGOS);
  useEffect(() => {
    if (!wanted) {
      return;
    }
    let live = true;
    const load = async (url: string | null) => {
      try {
        return url ? { aspect: await shapeOf(url), url } : null;
      } catch {
        // A logo that won't load: the brand's name stands in.
        return null;
      }
    };
    void Promise.all([load(dark), load(light)]).then(([onDark, onLight]) => {
      if (live) {
        setLogos({ dark: onDark, light: onLight });
      }
    });
    return () => {
      live = false;
    };
  }, [dark, light, wanted]);
  return logos;
};

/** The brand as a theme needs it; null until its type is ready. */
export const useThemeBrand = (
  kit: { name: string; resolvedDoc: BrandKitDoc } | null,
  colors: CoverColors,
  wanted: boolean
): ThemeBrand | null => {
  const doc = kit?.resolvedDoc ?? null;
  const name = kit?.name ?? "";
  const faces = useMemo(() => facesIn(doc), [doc]);
  const ready = useFacesReady(faces, wanted);
  const logo = useLogos(doc, wanted);
  // Measured again once the faces are in: a fallback's widths are wrong.
  const measure = useMemo(() => (ready ? measurer() : null), [ready]);
  const { accent, ground, main, second } = colors;
  return useMemo(
    () =>
      measure
        ? {
            colors: { accent, ground, main, second },
            faces,
            logo,
            measure,
            name,
            ...groundsIn(doc),
          }
        : null,
    [accent, doc, faces, ground, logo, main, measure, name, second]
  );
};
