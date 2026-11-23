import AiMagicIcon from "@hugeicons-pro/core-stroke-sharp/AiMagicIcon";
import ArrowUp02Icon from "@hugeicons-pro/core-stroke-sharp/ArrowUp02Icon";
import FolderAddIcon from "@hugeicons-pro/core-stroke-sharp/FolderAddIcon";
import Tick02Icon from "@hugeicons-pro/core-stroke-sharp/Tick02Icon";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "../kit/Button";
import { Input } from "../kit/Input";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import { go, projectPath, useProjects } from "../navigation";
import { AppIcon } from "./AppIcon";
import { nameProblem, STUDY_TYPES } from "./ProjectDialogs";
import "./SetupAssistant.css";

/**
 * First-project setup as a conversation: one question at a time on the left,
 * the project filling in on the right as it is answered.
 *
 * Scripted for now: the questions and their order are fixed, so a demo never
 * goes off script. A model can take over behind the same screen later by
 * deciding the next question and filling the same fields.
 */

type Field = "name" | "type" | "manuscript" | "question" | "documents";

interface Step {
  /** What the assistant asks. `{name}` is the answer to the first step. */
  ask: string;
  choices?: readonly string[];
  field: Field;
  label: string;
  /** Typed answers: the placeholder, and whether Skip is offered. */
  placeholder?: string;
  skippable?: boolean;
}

const STEPS: readonly Step[] = [
  {
    ask: "Hi. I'll set up your first project with you; it takes about a minute. What's the study called? A trial or project code works well.",
    field: "name",
    label: "Project name",
    placeholder: "e.g. LMX-402 Phase II",
  },
  {
    ask: "Thanks. What kind of study is {name}?",
    choices: STUDY_TYPES,
    field: "type",
    label: "Study type",
  },
  {
    ask: "What are you writing from it?",
    choices: ["Journal article", "Thesis chapter", "Conference abstract"],
    field: "manuscript",
    label: "Manuscript",
  },
  {
    ask: "In a sentence, what was the main question the study asked? It becomes the project's description, and it helps later when findings are generated.",
    field: "question",
    label: "Main question",
    placeholder: "e.g. Does LMX-402 extend progression-free survival?",
    skippable: true,
  },
  {
    ask: "Last one: are your results tables ready? You'll upload them in the first stage, Data Ingestion.",
    choices: ["Yes, I'll upload them next", "Not yet"],
    field: "documents",
    label: "Results documents",
  },
];

const DONE =
  "That's everything. Check the project on the right, then create it. You'll start in Data Ingestion.";

/** How long the assistant "types" before a message shows. */
const TYPING_MS = 650;

interface Message {
  from: "assistant" | "you";
  id: number;
  text: string;
}

const fill = (text: string, answers: Partial<Record<Field, string>>) =>
  text.replace("{name}", answers.name ?? "the study");

export function SetupAssistant() {
  const { add, projects } = useProjects();
  const { toast } = useToast();
  const [at, setAt] = useState(0);
  const [answers, setAnswers] = useState<Partial<Record<Field, string>>>({});
  const [messages, setMessages] = useState<Message[]>([]);
  const [typing, setTyping] = useState(true);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const log = useRef<HTMLOListElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const step = STEPS[at];
  const done = at >= STEPS.length;
  // Read when a question is asked, so typing an answer doesn't re-ask.
  const answersRef = useRef(answers);
  answersRef.current = answers;

  // Each question arrives after a short pause, as if typed.
  useEffect(() => {
    setTyping(true);
    const text = step ? fill(step.ask, answersRef.current) : DONE;
    const timer = window.setTimeout(() => {
      setMessages((list) => [
        ...list,
        { from: "assistant", id: list.length, text },
      ]);
      setTyping(false);
    }, TYPING_MS);
    return () => window.clearTimeout(timer);
  }, [step]);

  // A typed question puts the cursor in its answer field once it is asked.
  useEffect(() => {
    if (!typing) {
      form.current?.querySelector("input")?.focus();
    }
  }, [typing]);

  // The newest message stays in view. Only the log scrolls, never the
  // window (after every render: it is cheap).
  useEffect(() => {
    const list = log.current;
    if (list) {
      list.scrollTop = list.scrollHeight;
    }
  });

  const answer = (value: string, shown = value) => {
    if (!step) {
      return;
    }
    setMessages((list) => [
      ...list,
      { from: "you", id: list.length, text: shown },
    ]);
    setAnswers((was) => ({ ...was, [step.field]: value }));
    setDraft("");
    setError(null);
    setAt(at + 1);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = draft.trim();
    if (step?.field === "name") {
      const problem = nameProblem(projects, value);
      if (problem) {
        setError(problem);
        return;
      }
    }
    if (value) {
      answer(value);
    }
  };

  const create = () => {
    const name = answers.name ?? "";
    const project = add({
      detail: answers.question || answers.type || "",
      name,
    });
    toast(`${project.name} created.`);
    go(projectPath(project.id));
  };

  return (
    <main className="setup">
      <section aria-label="Setup assistant" className="setup__chat">
        <header className="setup__head">
          <Text as="h1" variant="h4">
            <AppIcon icon={AiMagicIcon} /> Set up a project
          </Text>
          <Button onClick={() => go("/dashboard")} variant="no-border-text">
            Use the form instead
          </Button>
        </header>
        <ol aria-live="polite" className="setup__log" ref={log}>
          {messages.map((message) => (
            <li
              className={`setup__message setup__message--${message.from}`}
              key={message.id}
            >
              {message.text}
            </li>
          ))}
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
        </ol>
        {done || typing || !step ? null : (
          <div className="setup__answer">
            {step.choices ? (
              <div className="setup__choices">
                {step.choices.map((choice) => (
                  <Button
                    key={choice}
                    onClick={() => answer(choice)}
                    variant="ghost"
                  >
                    {choice}
                  </Button>
                ))}
              </div>
            ) : (
              <form
                className="setup__form"
                noValidate
                onSubmit={submit}
                ref={form}
              >
                <Input
                  error={error}
                  label={step.label}
                  onValueChange={setDraft}
                  placeholder={step.placeholder}
                  value={draft}
                  variant="text-field"
                />
                {step.skippable ? (
                  <Button
                    onClick={() => answer("", "Skip for now")}
                    variant="no-border-text"
                  >
                    Skip
                  </Button>
                ) : null}
                <Button
                  aria-label="Send"
                  disabled={!draft.trim()}
                  leadingIcon={<AppIcon icon={ArrowUp02Icon} />}
                  type="submit"
                  variant="ghost"
                />
              </form>
            )}
          </div>
        )}
      </section>

      <aside aria-label="Your project" className="setup__sheet">
        <Text as="h2" variant="section-heading">
          Your project
        </Text>
        <dl className="setup__fields">
          {STEPS.map((s) => {
            const value = answers[s.field];
            return (
              <div
                className="setup__field"
                data-filled={value ? "" : undefined}
                key={s.field}
              >
                <dt>
                  {value ? <AppIcon icon={Tick02Icon} /> : null}
                  {s.label}
                </dt>
                <dd>{value || (s.field in answers ? "Skipped" : "—")}</dd>
              </div>
            );
          })}
        </dl>
        <div className="setup__create">
          <Button
            disabled={!done}
            leadingIcon={<AppIcon icon={FolderAddIcon} />}
            onClick={create}
          >
            Create project
          </Button>
        </div>
      </aside>
    </main>
  );
}
