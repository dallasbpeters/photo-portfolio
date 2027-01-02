import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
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
  "colors" | "cuts" | "faces" | "ink" | "logo" | "measure" | "name" | "paper"
>;

const MONO = /mono|code|typewriter/i;
const HEX = /^#[0-9a-f]{6}$/i;
/** Where no brand is picked, or it holds no face that can be loaded. */
const USUAL: ThemeAsk["faces"] = {
  body: "g:Geist",
  headline: "g:Literata",
  mono: "g:Space Mono",
};
/** Every weight the themes set words in. */
const WEIGHTS = [300, 400, 500, 600, 700, 800];

/** The brand's faces, and the weights it has of each. */
export const facesIn = (
  doc: Pick<BrandKitDoc, "typefaces"> | null
): Required<Pick<ThemeAsk, "cuts" | "faces">> => {
  const all = (doc?.typefaces ?? []).filter((face) => face.ref);
  if (all.length === 0) {
    return { cuts: {}, faces: USUAL };
  }
  const own = all.find((f) => MONO.test(f.role) || MONO.test(f.name));
  const rest = all.filter((f) => f !== own);
  const { body, headline } = facesOf(rest.length > 0 ? rest : all);
  // A brand with no mono face has its labels in its own body face, and never
  // in one it doesn't use.
  const mono = own ?? body;
  return {
    cuts: {
      body: body?.weights,
      headline: headline?.weights,
      mono: mono?.weights,
    },
    faces: {
      body: body?.ref ?? null,
      headline: headline?.ref ?? null,
      mono: mono?.ref ?? null,
    },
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

/** Loads a face in every weight, and says whether any of it came. */
const loadFace = async (ref: string): Promise<boolean> => {
  await loadFontRefReady(ref);
  if (!document.fonts) {
    return true;
  }
  const came = await Promise.all(
    WEIGHTS.map((weight) =>
      document.fonts.load(`${weight} 32px ${cssFamily(ref)}`).catch(() => [])
    )
  );
  return came.some((faces) => faces.length > 0);
};

/** Another font in its place looks like the cover ignored the brand. */
const sayMissing = (refs: string[]): void => {
  const names = refs.map((ref) => parseFontRef(ref)?.family ?? ref);
  toast.error(
    `${names.join(" and ")} didn't load, so words show in another font. Reload the page to try again.`,
    { id: "cover-fonts" }
  );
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
    const refs = [...new Set(key.split("|").filter(Boolean))];
    void Promise.all(refs.map(loadFace)).then((came) => {
      if (!live) {
        return;
      }
      const missing = refs.filter((_, i) => !came[i]);
      if (missing.length > 0) {
        sayMissing(missing);
      }
      setReady(key);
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
  const { cuts, faces } = useMemo(() => facesIn(doc), [doc]);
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
            cuts,
            faces,
            logo,
            measure,
            name,
            ...groundsIn(doc),
          }
        : null,
    [accent, cuts, doc, faces, ground, logo, main, measure, name, second]
  );
};
