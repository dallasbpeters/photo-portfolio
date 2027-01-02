import { ChevronDown, LayoutTemplate } from "lucide-react";
import { useMemo } from "react";
import { useActiveBrand } from "../../../brand/ActiveBrand";
import { brandColorsIn, colorsIn } from "../coverSettings";
import { PromptPop } from "../PromptPop";
import type { CoverStudio } from "../useCoverStudio";
import { frameFor, layersFor, shapeOf } from "./coverDesign";
import type { CoverTheme } from "./coverTheme";
import { COVER_THEMES, layoutFor } from "./coverThemes";
import { ThemePicture } from "./ThemePicture";
import { useThemeBrand } from "./themeBrand";
import { type Themes, useThemesHere } from "./useThemes";

/** A theme's first layout: with what was typed, or else with its own name. */
function ThemeChoice({
  brand,
  index,
  onPick,
  picked,
  theme,
  themes,
}: {
  brand: Themes["brand"];
  index: number;
  onPick: () => void;
  picked: boolean;
  theme: CoverTheme;
  themes: Themes;
}) {
  const { size, written } = themes;
  const shown = useMemo(() => {
    if (!brand) {
      return null;
    }
    const typed = written.words.headline || written.words.body;
    const words = typed
      ? written.words
      : { body: "", headline: theme.name, label: "" };
    const layout = layoutFor(theme, {
      ...brand,
      drawing: 0,
      ...shapeOf(size),
      image: null,
      tone: index,
      words,
    });
    return {
      frame: frameFor(size),
      layers: layersFor(
        {
          drawing: 0,
          image: null,
          layout: layout.id,
          theme: theme.id,
          // A different ground to each, so sixteen of them can be told apart.
          tone: index,
          words,
        },
        brand,
        size
      ),
    };
  }, [brand, index, size, theme, written]);
  return (
    <button
      aria-pressed={picked}
      className="theme-choice"
      onClick={onPick}
      title={theme.about}
      type="button"
    >
      {shown ? <ThemePicture {...shown} /> : <span className="theme-picture" />}
      <span>{theme.name}</span>
      <small>{theme.draws}</small>
    </button>
  );
}

function ThemeList({
  close,
  studio,
  themes,
}: {
  close: () => void;
  studio: CoverStudio;
  themes: Themes;
}) {
  const kit = useActiveBrand()?.kit ?? null;
  const { palette, values } = studio;
  // The maker's own is there only once a theme is in use.
  const brand = useThemeBrand(
    kit,
    colorsIn(values, brandColorsIn(values, palette)),
    true
  );
  const { choice, pick, theme: now } = themes;
  return (
    <div className="theme-list">
      <button
        aria-pressed={now === null}
        className="theme-list__none"
        onClick={() => {
          pick({ theme: null });
          close();
        }}
        type="button"
      >
        No theme, the picture alone
      </button>
      <div className="theme-list__grid">
        {COVER_THEMES.map((theme, i) => (
          <ThemeChoice
            brand={brand}
            index={i}
            key={theme.id}
            onPick={() => {
              if (studio.kind === "pattern") {
                studio.setKind("idea");
              }
              pick({
                layout: theme.id === choice.theme ? choice.layout : "",
                theme: theme.id,
                // On the ground it was picked on.
                tone: theme.id === choice.theme ? choice.tone : i,
              });
              close();
            }}
            picked={theme === now}
            theme={theme}
            themes={themes}
          />
        ))}
      </div>
    </div>
  );
}

/** Which theme a cover is set in, beside how it looks and what comes out. */
export function ThemePill({ studio }: { studio: CoverStudio }) {
  const themes = useThemesHere();
  if (!themes) {
    return null;
  }
  const name = themes.on ? themes.theme?.name : undefined;
  return (
    <PromptPop
      className="prompt__pill"
      label={`Theme: ${name ?? "none"}`}
      title="Theme"
      trigger={
        <>
          <LayoutTemplate aria-hidden size={16} />
          <span className="prompt__pill-words">
            {name ?? `Pick from ${COVER_THEMES.length} themes`}
          </span>
          <ChevronDown aria-hidden size={14} />
        </>
      }
      wide
    >
      {(close) => <ThemeList close={close} studio={studio} themes={themes} />}
    </PromptPop>
  );
}
