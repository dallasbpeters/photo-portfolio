import { useEffect, useRef } from "react";
import { fontRefId } from "../../../config/fontRef.js";
import { FONT_CHOICES, type FontChoice } from "../../../config/theme.js";
import { loadFontFace } from "../../theme/fonts";

/** The weights an app font has, in hundreds, for the kit to record. */
const weightsOf = (font: FontChoice): number[] => {
  const weights: number[] = [];
  for (let w = font.weight.min; w <= font.weight.max; w += 100) {
    weights.push(w);
  }
  return weights;
};

const REGULAR = 400;

/** The weight a name is drawn in: regular, or the nearest the family has. */
const defaultWeightOf = (font: FontChoice): number =>
  Math.min(Math.max(REGULAR, font.weight.min), font.weight.max);

/**
 * The app's own typefaces (Exposure and the rest, self-hosted), to add to a
 * brand kit beside Google, Fontshare and Adobe faces. Each name is drawn in
 * its own face.
 */
export function AppFontList({
  onAdd,
  taken,
}: {
  onAdd: (font: FontChoice, weights: number[]) => void;
  taken: Set<string>;
}) {
  const list = useRef<HTMLUListElement>(null);
  // Each name is drawn in its own face, one weight of it, once it is in view:
  // loading every weight of every family up front was hundreds of requests.
  useEffect(() => {
    const rows = list.current?.querySelectorAll<HTMLElement>("[data-font-id]");
    if (!rows) {
      return;
    }
    const seen = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) {
          continue;
        }
        const target = entry.target as HTMLElement;
        seen.unobserve(target);
        const font = FONT_CHOICES.find((f) => f.id === target.dataset.fontId);
        if (font) {
          void loadFontFace(font.id, defaultWeightOf(font));
        }
      }
    });
    for (const row of rows) {
      seen.observe(row);
    }
    return () => seen.disconnect();
  }, []);
  return (
    <ul className="brand-fonts__results" ref={list}>
      {FONT_CHOICES.map((font) => {
        const added = taken.has(
          fontRefId({
            family: font.label,
            fontId: font.id,
            kitId: null,
            source: "app",
          })
        );
        const weights = weightsOf(font);
        return (
          <li data-font-id={font.id} key={font.id}>
            <button
              className="brand-fonts__result"
              disabled={added}
              onClick={() => onAdd(font, weights)}
              type="button"
            >
              <span
                className="brand-fonts__name"
                style={{
                  fontFamily: font.stack,
                  fontWeight: defaultWeightOf(font),
                }}
              >
                {font.label}
              </span>
              <span className="brand-fonts__meta">
                {added
                  ? "Added"
                  : `+ Add · ${weights.length} weight${weights.length === 1 ? "" : "s"}`}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
