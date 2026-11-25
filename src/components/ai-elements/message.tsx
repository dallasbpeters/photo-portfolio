import type { UIMessage } from "ai";
import { type HTMLAttributes, memo } from "react";
import { Streamdown } from "streamdown";
import "./ai-elements.css";

/**
 * AI Elements' Message and MessageResponse (elements.ai-sdk.dev), vendored.
 *
 * The response renders streaming markdown through Streamdown, as AI Elements
 * does, without its code, maths and diagram plugins: the agent reports what
 * it did to a board in a sentence or two, and those plugins are megabytes.
 */

export type MessageProps = HTMLAttributes<HTMLDivElement> & {
  from: UIMessage["role"];
};

export const Message = ({ className, from, ...props }: MessageProps) => (
  <div
    className={["ai-message", `ai-message--${from}`, className]
      .filter(Boolean)
      .join(" ")}
    {...props}
  />
);

export const MessageContent = ({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) => (
  <div
    className={["ai-message__content", className].filter(Boolean).join(" ")}
    {...props}
  />
);

export const MessageResponse = memo(
  ({ children }: { children: string }) => (
    <Streamdown className="ai-message__response">{children}</Streamdown>
  ),
  (before, after) => before.children === after.children
);

MessageResponse.displayName = "MessageResponse";
