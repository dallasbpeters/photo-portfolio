import Add01Icon from "@hugeicons-pro/core-stroke-sharp/Add01Icon";
import ArrowUp02Icon from "@hugeicons-pro/core-stroke-sharp/ArrowUp02Icon";
import Mic01Icon from "@hugeicons-pro/core-stroke-sharp/Mic01Icon";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { AppIcon } from "../AppIcon";
import { STEPS, type Step } from "./setupScript";
import "./SetupComposer.css";
import { Alert } from "../../kit/Alert";

/**
 * The chat bar: one box at the foot of the conversation. What's typed
 * answers a written question (the name, the notes) or, while another kind
 * of question is open, goes to the assistant as a message. The + adds files
 * to an open upload; the step chip says where the setup stands; the
 * microphone dictates, where the browser can.
 */

/** Files from the chat bar's +, for the upload question that's open. */
export const ATTACH_EVENT = "pretext:setup-attach";

interface Recognition {
  continuous: boolean;
  interimResults: boolean;
  onend: (() => void) | null;
  onresult:
    | ((event: {
        results: ArrayLike<ArrayLike<{ transcript: string }>>;
      }) => void)
    | null;
  start: () => void;
  stop: () => void;
}

const speechRecognition = (): (new () => Recognition) | null => {
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as
    | (new () => Recognition)
    | null;
};

export function SetupComposer({
  busy,
  error,
  onSend,
  step,
}: {
  /** The assistant is replying: typing waits for it. */
  busy: boolean;
  error: string | null;
  onSend: (text: string) => void;
  /** The question that's open, if any. */
  step: Step | undefined;
}) {
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const recognition = useRef<Recognition | null>(null);
  const writes = step?.kind === "text";
  const canAttach = step?.kind === "upload";
  const Speech = speechRecognition();

  // A written question puts the cursor straight in the box.
  useEffect(() => {
    if (writes) {
      field.current?.focus();
    }
  }, [writes]);

  // The box grows with what's typed, up to a few lines.
  // biome-ignore lint/correctness/useExhaustiveDependencies: resize on each change of the text
  useEffect(() => {
    const box = field.current;
    if (box) {
      box.style.height = "auto";
      box.style.height = `${Math.min(box.scrollHeight, 160)}px`;
    }
  }, [draft]);

  const send = () => {
    const text = draft.trim();
    if (!text || busy) {
      return;
    }
    onSend(text);
    setDraft("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };

  const dictate = () => {
    if (!Speech) {
      return;
    }
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const r = new Speech();
    r.continuous = false;
    r.interimResults = false;
    r.onresult = (event) => {
      const said = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ");
      setDraft((was) => `${was}${was ? " " : ""}${said}`.trim());
    };
    r.onend = () => setListening(false);
    recognition.current = r;
    setListening(true);
    r.start();
  };

  const at = step ? STEPS.indexOf(step) + 1 : STEPS.length;
  return (
    <div className="setup-composer">
      <form
        className="setup-composer__box"
        data-invalid={error ? "" : undefined}
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <label className="setup-composer__label" htmlFor="setup-composer">
          {writes ? step?.label : "Message the assistant"}
        </label>
        <textarea
          aria-describedby={error ? "setup-composer-error" : undefined}
          aria-invalid={error ? true : undefined}
          className="setup-composer__field"
          id="setup-composer"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={
            writes
              ? (step?.placeholder ?? "Type your answer")
              : "Ask why, or say what you need"
          }
          ref={field}
          rows={1}
          value={draft}
        />
        <div className="setup-composer__bar">
          <button
            aria-label="Add files"
            className="setup-composer__icon"
            disabled={!canAttach}
            onClick={() => files.current?.click()}
            title={
              canAttach ? "Add files" : "Files go in at the upload questions"
            }
            type="button"
          >
            <AppIcon icon={Add01Icon} />
          </button>
          <input
            accept=".doc,.docx,.rtf,.pdf,.png,.jpg,.jpeg"
            hidden
            multiple
            onChange={(event) => {
              const picked = Array.from(event.target.files ?? []);
              if (picked.length > 0) {
                window.dispatchEvent(
                  new CustomEvent(ATTACH_EVENT, { detail: picked })
                );
              }
              event.target.value = "";
            }}
            ref={files}
            type="file"
          />
          <span className="setup-composer__step">
            {step ? step.stage : "Ready to create"}
            <span className="setup-composer__count">
              {Math.min(at, STEPS.length)} of {STEPS.length}
            </span>
          </span>
          <span className="setup-composer__end">
            {Speech ? (
              <button
                aria-label={listening ? "Stop dictating" : "Dictate"}
                aria-pressed={listening}
                className="setup-composer__icon"
                onClick={dictate}
                type="button"
              >
                <AppIcon icon={Mic01Icon} />
              </button>
            ) : null}
            <button
              aria-label="Send"
              className="setup-composer__send"
              disabled={!draft.trim() || busy}
              title="Send"
              type="submit"
            >
              <AppIcon icon={ArrowUp02Icon} />
            </button>
          </span>
        </div>
      </form>
      {error ? (
        <Alert
          className="setup-composer__error"
          id="setup-composer-error"
          variant="danger"
        >
          {error}
        </Alert>
      ) : (
        <p className="setup-composer__note">
          A scripted demo: the assistant follows a set path. Check anything it
          drafts against your data.
        </p>
      )}
    </div>
  );
}
