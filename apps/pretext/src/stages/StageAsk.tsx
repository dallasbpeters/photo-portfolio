import { useChat } from "@ai-sdk/react";
import ArrowUp02Icon from "@hugeicons-pro/core-stroke-sharp/ArrowUp02Icon";
import {
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppIcon } from "../shell/AppIcon";
import { manualTransport } from "./manualAnswers";
import "../shell/setup/SetupComposer.css";
import "./StageAsk.css";

/**
 * Ask about this page: a chat bar that answers from the user manual, with
 * the last few answers above it. On the page itself, where the questions
 * come up, rather than behind a help button.
 */
export function StageAsk({
  chapterId,
  placeholder,
}: {
  chapterId: string;
  placeholder: string;
}) {
  const transport = useMemo(() => manualTransport(chapterId), [chapterId]);
  const { messages, sendMessage, status } = useChat({
    id: `pretext-ask-${chapterId}`,
    transport,
  });
  const [draft, setDraft] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const busy = status !== "ready";
  const log = useRef<HTMLOListElement>(null);

  // A new question or answer scrolls into view above the bar.
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll on each new message
  useEffect(() => {
    log.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [messages.length, status]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: resize on each change of the text
  useEffect(() => {
    const box = field.current;
    if (box) {
      box.style.height = "auto";
      box.style.height = `${Math.min(box.scrollHeight, 140)}px`;
    }
  }, [draft]);

  const send = () => {
    const text = draft.trim();
    if (!text || busy) {
      return;
    }
    sendMessage({ text });
    setDraft("");
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };
  // The last three questions and their answers.
  const shown = messages.slice(-6);

  return (
    <>
      {/* The answers sit in the page above the bar, never over the page. */}
      {shown.length ? (
        <ol
          aria-label="Answers from the manual"
          aria-live="polite"
          className="stage-ask__log"
          ref={log}
        >
          {shown.map((m) => (
            <li
              className={`stage-ask__message stage-ask__message--${m.role === "user" ? "you" : "manual"}`}
              key={m.id}
            >
              {m.parts.flatMap((p) => (p.type === "text" ? [p.text] : []))}
            </li>
          ))}
          {status === "submitted" ? (
            <li className="stage-ask__message stage-ask__message--manual stage-ask__typing">
              Looking in the manual…
            </li>
          ) : null}
        </ol>
      ) : null}
      <section aria-label="Ask about this page" className="stage-ask">
        <form
          className="setup-composer__box"
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          <label className="setup-composer__label" htmlFor={`ask-${chapterId}`}>
            Ask about this page
          </label>
          <textarea
            className="setup-composer__field"
            id={`ask-${chapterId}`}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            ref={field}
            rows={1}
            value={draft}
          />
          <div className="setup-composer__bar">
            <span className="setup-composer__step">
              Answers from the user manual
            </span>
            <span className="setup-composer__end">
              <button
                aria-label="Ask"
                className="setup-composer__send"
                disabled={!draft.trim() || busy}
                type="submit"
              >
                <AppIcon icon={ArrowUp02Icon} />
              </button>
            </span>
          </div>
        </form>
      </section>
    </>
  );
}
