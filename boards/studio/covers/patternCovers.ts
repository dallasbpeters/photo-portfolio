import { coverPatternTool } from "../generators/coverPattern";
import { newSeed } from "../rng";
import type { StudioSize } from "../StudioSizeField";
import type { StudioValues } from "../types";
import type { MadeCover } from "./madeCovers";

/**
 * Pattern covers among the drawn ones. A pattern is made here from its
 * settings, so the list keeps those and draws it when it shows: no file is
 * stored until one is saved.
 */

export const PATTERN_TITLE = "Cover pattern";

/** One new arrangement, in these settings. */
export const newPattern = (
  values: StudioValues,
  palette: readonly string[],
  size: Pick<StudioSize, "h" | "w"> & { id?: string }
): MadeCover => {
  const seed = newSeed();
  return {
    asked: PATTERN_TITLE,
    height: size.h,
    pattern: { palette: [...palette], values: { ...values, seed } },
    prompt: "",
    scene: "",
    size: size.id,
    url: `pattern:${Date.now()}-${seed}`,
    width: size.w,
  };
};

export const patternSvg = (
  values: StudioValues,
  palette: readonly string[],
  size: Pick<StudioSize, "h" | "w">
): string =>
  coverPatternTool.render(values, {
    height: size.h,
    image: null,
    palette: [...palette],
    width: size.w,
  });

export const svgAddress = (svg: string): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

const drawn = new Map<string, string>();

/** The cover's picture: its file, or the pattern drawn from its settings. */
export const coverSrc = (cover: MadeCover): string => {
  if (!cover.pattern) {
    return cover.url;
  }
  const known = drawn.get(cover.url);
  if (known) {
    return known;
  }
  const { palette, values } = cover.pattern;
  const src = svgAddress(
    patternSvg(values, palette, { h: cover.height, w: cover.width })
  );
  drawn.set(cover.url, src);
  return src;
};
