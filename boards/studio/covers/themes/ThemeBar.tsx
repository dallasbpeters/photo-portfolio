import { Shuffle, X } from "lucide-react";
import type { CoverStudio } from "../useCoverStudio";
import { ThemePicture } from "./ThemePicture";
import { tonesOf } from "./themeColors";
import { type Themes, useThemesHere } from "./useThemes";
import "./themes.css";

/** Where the picture comes from, in a few words. */
const pictureLine = (themes: Themes): string => {
  const { choice, layout, ownStyle, plan, theme, written } = themes;
  if (!Object.values(written.words).some(Boolean)) {
    return "With no words it looks like this. Type @headline to add some.";
  }
  if (layout?.picture === "none") {
    return written.picture
      ? "This layout is drawn here, with no picture."
      : "Drawn here, free.";
  }
  if (plan.from === "model") {
    const how =
      choice.own && ownStyle ? "your own style" : theme?.draws.toLowerCase();
    return `Draws what you described: ${how}.`;
  }
  return plan.from === "hand"
    ? "Uses this picture, so words and layouts are free to change."
    : "Say what the picture shows, or leave it and it is drawn here.";
};

/** The grounds the theme runs through. */
function Tones({ themes }: { themes: Themes }) {
  const { brand, choice, pick } = themes;
  if (!brand) {
    return null;
  }
  const tones = tonesOf(brand);
  return (
    <fieldset aria-label="Ground" className="theme-bar__tones">
      {tones.map(({ ground }, i) => (
        <button
          aria-label={`Ground ${i + 1}`}
          aria-pressed={choice.tone % tones.length === i}
          className="theme-bar__tone"
          key={ground}
          onClick={() => pick({ tone: i })}
          style={{ background: ground }}
          type="button"
        />
      ))}
    </fieldset>
  );
}

/**
 * The theme in use, under the prompt: each of its layouts as the cover would
 * come out, changing as the words are typed.
 */
export function ThemeBar({ studio }: { studio: CoverStudio }) {
  const themes = useThemesHere();
  if (!themes?.on) {
    return null;
  }
  const {
    choice,
    layout,
    layouts,
    make,
    ownStyle,
    pick,
    plan,
    ready,
    theme,
    unused,
  } = themes;
  return (
    <section aria-label={`${theme?.name} theme`} className="theme-bar">
      <div className="theme-bar__row">
        {layouts.length > 0 ? (
          layouts.map(({ frame, layers, layout: one }) => (
            <button
              aria-pressed={one === layout}
              className="theme-choice theme-bar__layout"
              key={one.id}
              onClick={() => pick({ layout: one.id })}
              type="button"
            >
              <ThemePicture frame={frame} layers={layers} />
              <span>{one.label}</span>
            </button>
          ))
        ) : (
          <p className="cover-maker__label" role="status">
            Loading the brand’s type…
          </p>
        )}
      </div>
      <div className="theme-bar__foot">
        {plan.from === "hand" ? (
          <span className="theme-bar__hand">
            <img alt="" height={36} src={plan.url} width={36} />
            <button
              aria-label="Take this picture out"
              onClick={() => {
                if (themes.atHand?.url === plan.url) {
                  themes.dropPicture();
                } else {
                  studio.setReferences(
                    studio.references.filter((r) => r.url !== plan.url)
                  );
                }
              }}
              title="Take this picture out"
              type="button"
            >
              <X aria-hidden size={12} />
            </button>
          </span>
        ) : null}
        <p className="theme-bar__note">
          {unused.length > 0
            ? `This layout has no ${unused.map((id) => `@${id}`).join(" or ")}. The words are kept for one that does.`
            : pictureLine(themes)}
        </p>
        {ownStyle && layout?.picture !== "none" ? (
          <button
            aria-pressed={choice.own}
            className="studio__button"
            onClick={() => pick({ own: !choice.own })}
            title="Draw the picture in the style written under Look, and not the theme’s own way"
            type="button"
          >
            Draw in my style
          </button>
        ) : null}
        <Tones themes={themes} />
        <button
          className="studio__button"
          onClick={() => pick({ drawing: choice.drawing + 1 })}
          title="The theme’s next drawing or arrangement"
          type="button"
        >
          <Shuffle aria-hidden size={14} />
          Another drawing
        </button>
        <button
          className="studio__button"
          disabled={!ready}
          onClick={() => void make(layouts.map((one) => one.layout))}
          title="One cover in each layout, on a ground of its own"
          type="button"
        >
          Make all {layouts.length}
        </button>
      </div>
    </section>
  );
}
