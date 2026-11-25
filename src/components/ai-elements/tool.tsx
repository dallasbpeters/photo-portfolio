import { Collapsible } from "@base-ui/react/collapsible";
import type { DynamicToolUIPart, ToolUIPart } from "ai";
import type { ReactNode } from "react";
import "./ai-elements.css";

/**
 * AI Elements' Tool (elements.ai-sdk.dev), vendored: one tool call as a row
 * that says what it is and how it went, opening to show what was sent and
 * what came back. The state is words at the right, in tabular figures;
 * colour only for an error, the state worth noticing.
 */

export type ToolPart = ToolUIPart | DynamicToolUIPart;

const STATUS: Record<ToolPart["state"], string> = {
  "approval-requested": "Waiting",
  "approval-responded": "Answered",
  "input-available": "Running",
  "input-streaming": "Pending",
  "output-available": "Done",
  "output-denied": "Denied",
  "output-error": "Failed",
};

export const Tool = ({
  children,
  defaultOpen = false,
}: {
  children: ReactNode;
  defaultOpen?: boolean;
}) => (
  <Collapsible.Root className="ai-tool" defaultOpen={defaultOpen}>
    {children}
  </Collapsible.Root>
);

export const ToolHeader = ({
  state,
  title,
}: {
  state: ToolPart["state"];
  title: string;
}) => (
  <Collapsible.Trigger className="ai-tool__header" data-tool-state={state}>
    <span className="ai-tool__title">{title}</span>
    <span className="ai-tool__state">{STATUS[state]}</span>
  </Collapsible.Trigger>
);

export const ToolContent = ({ children }: { children: ReactNode }) => (
  <Collapsible.Panel className="ai-tool__content">{children}</Collapsible.Panel>
);

const pretty = (value: unknown): string =>
  typeof value === "string" ? value : JSON.stringify(value, null, 2);

export const ToolInput = ({ input }: { input: ToolPart["input"] }) => (
  <div className="ai-tool__section">
    <h4 className="ai-tool__label">Sent</h4>
    <pre className="ai-tool__code">{pretty(input ?? {})}</pre>
  </div>
);

export const ToolOutput = ({
  errorText,
  output,
}: {
  errorText: ToolPart["errorText"];
  output: ToolPart["output"];
}) => {
  if (!(output || errorText)) {
    return null;
  }
  return (
    <div className="ai-tool__section">
      <h4 className="ai-tool__label">{errorText ? "Error" : "Result"}</h4>
      <pre
        className={
          errorText ? "ai-tool__code ai-tool__code--error" : "ai-tool__code"
        }
      >
        {errorText ?? pretty(output)}
      </pre>
    </div>
  );
};
