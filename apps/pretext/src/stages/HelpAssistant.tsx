import BubbleChatQuestionIcon from "@hugeicons-pro/core-stroke-sharp/BubbleChatQuestionIcon";
import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import { useEffect, useRef, useState } from "react";
import { Button } from "../kit/Button";
import { Text } from "../kit/Text";
import { projects, stages } from "../navigation";
import { AppIcon } from "../shell/AppIcon";
import { StageAsk } from "./StageAsk";
import type { StudyState } from "./useStudy";
import "./HelpAssistant.css";

const NAME = "Ask Pretext Help";

/** The walkthrough's opening turns, saying which setup steps are already done. */
function firstSteps(state: StudyState) {
  const has = (category: string) =>
    state.files.some((f) => f.category === category);
  return [
    "Welcome to your new project. I'll walk you through setup, one step at a time.",
    has("results")
      ? "1. Study results: done. Your tables and figures are in."
      : "1. Add the study results: the analysed tables and figures. Word or RTF tables work best.",
    has("context")
      ? "2. Study context: done. Your protocol is in."
      : "2. Add the study context: the protocol, or a synopsis of its objectives and design.",
    "3. Add anything else that helps, such as a statistical analysis plan. This step is optional.",
    "Pretext reads each file as it arrives. Ask me anything along the way. I'll move to the corner once you start.",
  ];
}

const introKey = (project: string) => `pretext-help-intro-${project}`;

function readIntroSeen(project: string) {
  try {
    return localStorage.getItem(introKey(project)) === "seen";
  } catch {
    return false;
  }
}

/** Brings the setup step that's open into view, with focus on its first control. */
function goToUpload() {
  const step =
    document.querySelector<HTMLElement>('.guide__step[data-state="open"]') ??
    document.querySelector<HTMLElement>(".guide");
  step?.scrollIntoView({ behavior: "smooth", block: "center" });
  step
    ?.querySelector<HTMLElement>("button, input, textarea")
    ?.focus({ preventScroll: true });
}

/**
 * Pretext Help: the chat that answers from the user manual. On a brand-new
 * project it opens in the centre with the first instructions. Once you
 * start uploading, or move it aside, it docks to a labelled button at the
 * lower right and opens beside the page from there, on every stage.
 */
export function HelpAssistant({
  project,
  stage,
  state,
}: {
  project: string;
  stage: number;
  state: StudyState;
}) {
  const [introSeen, setIntroSeen] = useState(() => readIntroSeen(project));
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  // Brand new: made in this demo, not one of the seeded projects.
  const isNew = !projects.some((p) => p.id === project);
  const centred = stage === 0 && isNew && !introSeen;
  const fileCount = state.files.length;
  const [startCount] = useState(fileCount);
  const [, , chapterId] = stages[stage];

  const dock = (reopen: boolean, moveFocus = true) => {
    try {
      localStorage.setItem(introKey(project), "seen");
    } catch {
      // Docked for this visit without storage.
    }
    setIntroSeen(true);
    setOpen(reopen);
    // Focus follows the chat to its button in the corner.
    if (moveFocus) {
      requestAnimationFrame(() => launcher.current?.focus());
    }
  };

  // The first upload docks the walkthrough: guidance stays where it began.
  // biome-ignore lint/correctness/useExhaustiveDependencies: dock once files arrive
  useEffect(() => {
    if (centred && fileCount > startCount) {
      dock(false, false);
    }
  }, [fileCount]);

  // Opening moves focus into the chat; Escape docks or closes it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on opening only
  useEffect(() => {
    if (!(centred || open)) {
      return;
    }
    panel.current?.querySelector<HTMLElement>("textarea")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }
      if (centred) {
        dock(false);
      } else {
        setOpen(false);
      }
      launcher.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [centred, open]);

  const chat = (
    <StageAsk
      chapterId={chapterId}
      placeholder={
        stage === 0
          ? "Ask about this step, e.g. what counts as study context?"
          : `Ask about ${stages[stage][0]}`
      }
    />
  );

  if (centred) {
    return (
      <div className="help-assistant__scrim">
        <section
          aria-labelledby="help-assistant-title"
          aria-modal="true"
          className="help-assistant help-assistant--centred"
          ref={panel}
          role="dialog"
        >
          <HelpHead closeLabel="Move to corner" onClose={() => dock(false)} />
          <ol className="help-assistant__intro">
            {firstSteps(state).map((line) => (
              <li
                className="stage-ask__message stage-ask__message--manual"
                key={line}
              >
                {line}
              </li>
            ))}
          </ol>
          <div className="help-assistant__start">
            <Button
              onClick={() => {
                dock(false);
                requestAnimationFrame(goToUpload);
              }}
            >
              Start uploading
            </Button>
          </div>
          {chat}
        </section>
      </div>
    );
  }

  return (
    <>
      {open ? (
        <section
          aria-labelledby="help-assistant-title"
          className="help-assistant help-assistant--docked"
          ref={panel}
        >
          <HelpHead closeLabel="Close help" onClose={() => setOpen(false)} />
          <div className="help-assistant__log">
            <Text className="notice" variant="small">
              Ask how to do anything on {stages[stage][0]}. Answers come from
              the user manual.
            </Text>
            {chat}
          </div>
        </section>
      ) : null}
      <button
        aria-expanded={open}
        aria-label={NAME}
        className="help-assistant__launcher"
        onClick={() => setOpen((o) => !o)}
        ref={launcher}
        title={NAME}
        type="button"
      >
        <AppIcon icon={BubbleChatQuestionIcon} />
        <span className="help-assistant__launcher-label">{NAME}</span>
      </button>
    </>
  );
}

function HelpHead({
  closeLabel,
  onClose,
}: {
  closeLabel: string;
  onClose: () => void;
}) {
  return (
    <header className="help-assistant__head">
      <h2 className="help-assistant__title" id="help-assistant-title">
        <AppIcon icon={BubbleChatQuestionIcon} /> Pretext Help
      </h2>
      <Button
        aria-label={closeLabel}
        leadingIcon={<AppIcon icon={Cancel01Icon} />}
        onClick={onClose}
        variant="no-border-text"
      />
    </header>
  );
}
