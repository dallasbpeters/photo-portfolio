import { useMemo } from "react";
import { coverPatternTool } from "../generators/coverPattern";
import type { StudioValues } from "../types";
import { patternSvg, svgAddress } from "./patternCovers";
import { type CoverStudio, PATTERN_DEFAULTS } from "./useCoverStudio";

/**
 * A pattern has no words to type: in their place, its looks as they will
 * come out in the brand's colors, and one press picks where to start.
 */

const TILE = { h: 180, w: 320 };

/** The settings a look decides; the colors and the size stay as they are. */
const DECIDES = ["across", "fill", "large", "on"] as const;

const withLook = (pattern: StudioValues, look: StudioValues): StudioValues => ({
  ...pattern,
  ...Object.fromEntries(
    DECIDES.map((key) => [key, look[key] ?? PATTERN_DEFAULTS[key] ?? null])
  ),
});

export function PatternLooks({ studio }: { studio: CoverStudio }) {
  const { onPattern, pattern, patternPalette } = studio;
  const palette = patternPalette.join();
  const looks = useMemo(
    () =>
      (coverPatternTool.looks ?? []).map((look) => {
        const values = withLook(pattern, look.values);
        const svg = patternSvg(
          { ...values, seed: 7 },
          palette.split(","),
          TILE
        );
        return {
          name: look.name,
          on: DECIDES.every((key) => values[key] === pattern[key]),
          src: svgAddress(svg),
          values,
        };
      }),
    [palette, pattern]
  );
  return (
    <fieldset aria-label="Look" className="cover-looks">
      {looks.map((look) => (
        <button
          aria-pressed={look.on}
          className="cover-looks__one"
          key={look.name}
          onClick={() => onPattern(look.values)}
          type="button"
        >
          <img alt="" height={TILE.h} src={look.src} width={TILE.w} />
          <span>{look.name}</span>
        </button>
      ))}
    </fieldset>
  );
}
