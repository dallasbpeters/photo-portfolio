import type { ChatStatus } from "ai";
import {
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  useState,
} from "react";
import { Button } from "../ui/button";
import "./ai-elements.css";

/**
 * AI Elements' PromptInput (elements.ai-sdk.dev), cut down to the parts a
 * canvas needs: a form, its textarea, and the submit button that turns into
 * Stop while the reply is coming. Enter sends, Shift+Enter is a new line,
 * and nothing sends mid-composition (an IME), as in AI Elements. Attachments,
 * model pickers and the rest of the original are left out.
 */

export interface PromptInputMessage {
  text: string;
}

export const PromptInput = ({
  children,
  onSubmit,
}: {
  children: ReactNode;
  onSubmit: (message: PromptInputMessage, event: FormEvent) => void;
}) => (
  <form
    className="ai-prompt"
    onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const text = String(data.get("message") ?? "");
      onSubmit({ text }, event);
      event.currentTarget.reset();
    }}
  >
    {children}
  </form>
);

export const PromptInputTextarea = ({
  label,
  maxLength,
  placeholder,
}: {
  label: string;
  maxLength?: number;
  placeholder?: string;
}) => {
  const [composing, setComposing] = useState(false);
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey || composing) {
      return;
    }
    e.preventDefault();
    e.currentTarget.form?.requestSubmit();
  };
  return (
    <textarea
      aria-label={label}
      className="ai-prompt__textarea"
      maxLength={maxLength}
      name="message"
      onCompositionEnd={() => setComposing(false)}
      onCompositionStart={() => setComposing(true)}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      rows={3}
    />
  );
};

export const PromptInputFooter = ({ children }: { children: ReactNode }) => (
  <div className="ai-prompt__footer">{children}</div>
);

export const PromptInputSubmit = ({
  onStop,
  status,
}: {
  onStop: () => void;
  status: ChatStatus;
}) => {
  const working = status === "submitted" || status === "streaming";
  return working ? (
    <Button onClick={onStop} type="button" variant="outline">
      Stop
    </Button>
  ) : (
    <Button type="submit" variant="default">
      Send
    </Button>
  );
};
