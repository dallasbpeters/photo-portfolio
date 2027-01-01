import { useMemo } from "react";
import { COVER_TYPES, coverType } from "../generators/coverTypes";
import { patternSvg, svgAddress } from "./patternCovers";
import type { CoverStudio } from "./useCoverStudio";

/**
 * A pattern has no words to type: in their place is every type of pattern,
 * drawn small in the cover's colors. One press picks one.
 */

const TILE = { h: 180, w: 320 };

/** One arrangement for them all, where each type reads well at this size. */
const SEED = 21;

export function PatternLooks({ studio }: { studio: CoverStudio }) {
  const { onPattern, pattern, patternPalette } = studio;
  const palette = patternPalette.join();
  // Only what changes how they look: picking a type must not draw them again.
  const shared = JSON.stringify({ ...pattern, seed: SEED, type: "" });
  const drawn = useMemo(
    () =>
      COVER_TYPES.map(({ id, name }) => ({
        id,
        name,
        src: svgAddress(
          patternSvg(
            { ...JSON.parse(shared), type: id },
            palette.split(","),
            TILE
          )
        ),
      })),
    [palette, shared]
  );
  const now = coverType(pattern).id;
  return (
    <fieldset aria-label="Type of pattern" className="cover-looks">
      {drawn.map(({ id, name, src }) => (
        <button
          aria-pressed={id === now}
          className="cover-looks__one"
          key={id}
          onClick={() => onPattern({ ...pattern, type: id })}
          type="button"
        >
          <img alt="" height={TILE.h} src={src} width={TILE.w} />
          <span>{name}</span>
        </button>
      ))}
    </fieldset>
  );
}
