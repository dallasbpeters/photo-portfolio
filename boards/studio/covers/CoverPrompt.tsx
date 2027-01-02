import { ArrowRight, ArrowUp } from "lucide-react";
import { type CSSProperties, type RefObject, useEffect, useState } from "react";
import { coverModel } from "../../../config/coverModels";
import { AirtablePill } from "./AirtablePill";
import { brandColorsIn, colorsIn } from "./coverSettings";
import { OutputPill } from "./OutputPill";
import { PatternLooks } from "./PatternLooks";
import { LookPill, StartPill } from "./PromptPills";
import { PromptWords } from "./PromptWords";
import { coverSrc } from "./patternCovers";
import {
  costLine,
  LABEL,
  makeLabel,
  modeOf,
  THEMED_LABEL,
  themedCost,
} from "./promptCopy";
import { ReferencePicker } from "./ReferencePicker";
import { ThemePill } from "./themes/ThemePill";
import { useThemesHere } from "./themes/useThemes";
import type { CoverStudio } from "./useCoverStudio";
import "./CoverPrompt.css";

/**
 * The prompt: the words, with room around them, and one button. What they
 * start from is in the box's corner; everything else is on two pills under
 * it. The same box changes a cover that was made.
 */

/** Which cover the words will change, and the way back to a new one. */
function Changing({ studio }: { studio: CoverStudio }) {
  const { changing, startChange } = studio;
  if (!changing) {
    return null;
  }
  return (
    <div className="prompt__changing">
      <img alt="" height={36} src={coverSrc(changing)} width={64} />
      <span>
        Changing this cover with {coverModel(changing.model).label}. It stays,
        and a new one is made.
      </span>
      <button
        className="prompt__start"
        onClick={() => startChange(null)}
        type="button"
      >
        Cancel
      </button>
    </div>
  );
}

/** The brand's own colors, for the thin line around the box. */
const edgeOf = ({ palette, values }: CoverStudio): CSSProperties => {
  const { accent, main, second } = colorsIn(
    values,
    brandColorsIn(values, palette)
  );
  return {
    "--edge-accent": accent,
    "--edge-main": main,
    "--edge-second": second,
  } as CSSProperties;
};

export function CoverPrompt({
  first,
  onMade,
  place,
  studio,
}: {
  /** Nothing made yet: the prompt has the page, and asks out loud. */
  first: boolean;
  /** Making has started: bring the newest covers into view. */
  onMade: () => void;
  place: RefObject<HTMLElement | null>;
  studio: CoverStudio;
}) {
  const [choosing, setChoosing] = useState(false);
  const mode = modeOf(studio);
  const themes = useThemesHere();
  const themed = themes?.on ? themes : null;
  const ready = themed ? themed.ready : studio.ready;
  const send = () => {
    if (themed) {
      if (themed.ready && themed.layout) {
        void themed.make([themed.layout]);
        onMade();
      }
      return;
    }
    if (studio.ready) {
      studio.submit();
      onMade();
    }
  };
  const label = themed ? "Make the cover" : makeLabel(studio);
  return (
    <section
      aria-label="Make a cover"
      className="prompt"
      data-first={first}
      ref={place}
    >
      {first ? (
        <p className="prompt__title">{themed ? THEMED_LABEL : LABEL[mode]}</p>
      ) : null}
      <form
        className="prompt__edge"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
        style={edgeOf(studio)}
      >
        <div className="prompt__box">
          <Changing studio={studio} />
          {mode === "pattern" ? (
            <PatternLooks studio={studio} />
          ) : (
            <PromptWords onSend={send} studio={studio} />
          )}
          <div className="prompt__foot">
            {mode === "change" ? null : <StartPill studio={studio} />}
            {mode === "idea" || mode === "scene" ? (
              <AirtablePill studio={studio} />
            ) : null}
            <span aria-live="polite" className="prompt__cost">
              {themed ? themedCost(themed) : costLine(studio)}
            </span>
            <button
              aria-label={label}
              className="prompt__make"
              disabled={!ready}
              title={label}
              type="submit"
            >
              <ArrowRight aria-hidden size={22} />
            </button>
          </div>
        </div>
      </form>
      <div className="prompt__pills">
        <LookPill onReferences={() => setChoosing(true)} studio={studio} />
        {mode === "change" ? null : <ThemePill studio={studio} />}
        {mode === "change" ? null : <OutputPill studio={studio} />}
      </div>
      <ReferencePicker
        model={studio.model}
        onChange={studio.setReferences}
        onOpenChange={setChoosing}
        open={choosing}
        references={studio.references}
      />
    </section>
  );
}

/** The way back to the prompt, from further down the covers. */
export function BackToPrompt({
  onPress,
  place,
}: {
  onPress: () => void;
  place: RefObject<HTMLElement | null>;
}) {
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!(place.current && "IntersectionObserver" in window)) {
      return;
    }
    const watch = new IntersectionObserver(([seen]) =>
      setAway(
        Boolean(seen && !seen.isIntersecting && seen.boundingClientRect.top < 0)
      )
    );
    watch.observe(place.current);
    return () => watch.disconnect();
  }, [place]);
  return away ? (
    <div className="prompt-back">
      <button className="prompt-back__button" onClick={onPress} type="button">
        <ArrowUp aria-hidden size={16} />
        New cover
      </button>
    </div>
  ) : null;
}
