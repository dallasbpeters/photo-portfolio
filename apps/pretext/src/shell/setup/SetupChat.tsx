import { useEffect, useRef, useState } from "react";
import { useProjects } from "../../navigation";
import { nameProblem } from "../ProjectDialogs";
import {
  ChoiceAnswer,
  FindingsAnswer,
  FormAnswer,
  TextAnswer,
  TopicsAnswer,
  UploadAnswer,
} from "./SetupAnswers";
import {
  answered,
  DONE_MESSAGE,
  fillAsk,
  nextStep,
  STEPS,
  type Step,
  saidFor,
} from "./setupScript";
import { useSetup } from "./setupStore";

/** How long the assistant "types" before a new question shows. */
const TYPING_MS = 650;

function AnswerFor({
  onAnswer,
  step,
}: {
  onAnswer: (value: unknown) => void;
  step: Step;
}) {
  const { projects } = useProjects();
  switch (step.kind) {
    case "choice":
      return <ChoiceAnswer onAnswer={onAnswer} step={step} />;
    case "upload":
      return <UploadAnswer onAnswer={onAnswer} step={step} />;
    case "findings":
      return <FindingsAnswer onAnswer={onAnswer} />;
    case "topics":
      return <TopicsAnswer onAnswer={onAnswer} />;
    case "form":
      return <FormAnswer onAnswer={onAnswer} />;
    default:
      return (
        <TextAnswer
          check={
            step.id === "name"
              ? (value) => nameProblem(projects, value)
              : undefined
          }
          onAnswer={onAnswer}
          step={step}
        />
      );
  }
}

/**
 * The conversation, rebuilt from the saved answers: each answered step is the
 * assistant's question and what was said, then the question now open. Only a
 * question reached in this visit "types"; one reached earlier just shows.
 */
export function SetupChat() {
  const { answer, answers } = useSetup();
  const at = nextStep(answers);
  const done = at < 0;
  const [shown, setShown] = useState(at);
  const typing = !done && shown !== at;
  const log = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (shown === at) {
      return;
    }
    const timer = window.setTimeout(() => setShown(at), TYPING_MS);
    return () => window.clearTimeout(timer);
  }, [at, shown]);

  // The newest message stays in view; only the log scrolls, never the page.
  useEffect(() => {
    const list = log.current;
    if (list) {
      list.scrollTop = list.scrollHeight;
    }
  });

  const step = done ? null : STEPS[at];
  const visible = STEPS.filter((s) => answered(answers, s) || s === step);
  return (
    <div className="setup__chat">
      <ol aria-live="polite" className="setup__log" ref={log}>
        {visible.map((s, i) => {
          const heading = visible[i - 1]?.stage === s.stage ? null : s.stage;
          const open = s === step;
          return [
            heading ? (
              <li className="setup__stage" key={`stage-${s.id}`}>
                {heading}
              </li>
            ) : null,
            open && typing ? null : (
              <li
                className="setup__message setup__message--assistant"
                key={`ask-${s.id}`}
              >
                {fillAsk(s, answers)}
              </li>
            ),
            open ? null : (
              <li
                className="setup__message setup__message--you"
                key={`said-${s.id}`}
              >
                {saidFor(s, answers)}
              </li>
            ),
          ];
        })}
        {typing ? (
          <li
            aria-label="The assistant is typing"
            className="setup__message setup__message--assistant setup__typing"
          >
            <span />
            <span />
            <span />
          </li>
        ) : null}
        {done ? (
          <li className="setup__message setup__message--assistant">
            {DONE_MESSAGE}
          </li>
        ) : null}
      </ol>
      {step && !typing ? (
        <div className="setup__answer">
          <AnswerFor
            key={step.id}
            onAnswer={(value) => answer(step.id, value)}
            step={step}
          />
        </div>
      ) : null}
    </div>
  );
}
