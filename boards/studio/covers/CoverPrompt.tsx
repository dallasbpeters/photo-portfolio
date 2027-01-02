import { ArrowRight, ArrowUp } from "lucide-react";
import { type CSSProperties, type RefObject, useEffect, useState } from "react";
import { AirtablePill } from "./AirtablePill";
import { AddPicture, ChangeLimit, ChangePictures } from "./ChangePictures";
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
  const { changing, model, startChange } = studio;
  if (!changing) {
    return null;
  }
  return (
    <div className="prompt__changing">
      <img
        alt=""
        height={36}
        src={changing.design?.image ?? coverSrc(changing)}
        width={64}
      />
      <span>
        Changing {changing.design ? "this cover's picture" : "this cover"} with{" "}
        {model.label}. It stays, and a new one is made.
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

/** What the button does, for how much, and whether it can: a cover, one in a theme, a change. */
const useSend = (studio: CoverStudio, onMade: () => void) => {
  const themes = useThemesHere();
  const themed = themes?.on ? themes : null;
  const { changing } = studio;
  /** A cover with words: only the picture in it changes. */
  const inside = changing?.design ? (themes?.inside ?? null) : null;
  const studioReady = studio.ready && Boolean(inside || !changing?.design);
  const ready = themed ? themed.ready : studioReady;
  const send = () => {
    if (themed) {
      if (themed.ready && themed.layout) {
        void themed.make([themed.layout]);
        onMade();
      }
      return;
    }
    if (studioReady) {
      studio.submit(inside);
      onMade();
    }
  };
  const label = themed ? "Make the cover" : makeLabel(studio);
  const cost = themed ? themedCost(themed) : costLine(studio, inside?.size);
  return { cost, label, ready, send, themed };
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
  const { cost, label, ready, send, themed } = useSend(studio, onMade);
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
          <ChangePictures onOpen={() => setChoosing(true)} studio={studio} />
          <ChangeLimit studio={studio} />
          <div className="prompt__foot">
            {mode === "change" ? (
              <AddPicture onOpen={() => setChoosing(true)} studio={studio} />
            ) : (
              <StartPill studio={studio} />
            )}
            {mode === "idea" || mode === "scene" ? (
              <AirtablePill studio={studio} />
            ) : null}
            <span aria-live="polite" className="prompt__cost">
              {cost}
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
        changing={mode === "change"}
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
