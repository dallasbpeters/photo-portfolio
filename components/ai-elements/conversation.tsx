import { HugeiconsIcon } from "@hugeicons/react";
import ArrowDown01Icon from "@hugeicons-pro/core-stroke-standard/ArrowDown01Icon";
import type { ComponentProps } from "react";
import { StickToBottom, useStickToBottomContext } from "use-stick-to-bottom";
import "./ai-elements.css";

/**
 * AI Elements' Conversation (elements.ai-sdk.dev), vendored.
 *
 * The same parts and behaviour — a log that keeps to the newest message
 * unless you scroll up, with a button back down — styled with named classes
 * in ai-elements.css rather than utilities, so it takes the board's own ink
 * and passes the project's UI lint.
 */

const join = (...names: (string | false | undefined)[]) =>
  names.filter(Boolean).join(" ");

export type ConversationProps = ComponentProps<typeof StickToBottom>;

export const Conversation = ({ className, ...props }: ConversationProps) => (
  <StickToBottom
    className={join("ai-conversation", className)}
    initial="smooth"
    resize="smooth"
    role="log"
    {...props}
  />
);

export type ConversationContentProps = ComponentProps<
  typeof StickToBottom.Content
>;

export const ConversationContent = ({
  className,
  ...props
}: ConversationContentProps) => (
  <StickToBottom.Content
    className={join("ai-conversation__content", className)}
    {...props}
  />
);

export type ConversationEmptyStateProps = ComponentProps<"div"> & {
  description?: string;
  title?: string;
};

export const ConversationEmptyState = ({
  className,
  description,
  title = "No messages yet",
  ...props
}: ConversationEmptyStateProps) => (
  <div className={join("ai-conversation__empty", className)} {...props}>
    <p className="ai-conversation__empty-title">{title}</p>
    {description ? <p>{description}</p> : null}
  </div>
);

export const ConversationScrollButton = () => {
  const { isAtBottom, scrollToBottom } = useStickToBottomContext();
  if (isAtBottom) {
    return null;
  }
  return (
    <button
      aria-label="Scroll to the newest"
      className="ai-conversation__scroll"
      onClick={() => void scrollToBottom()}
      type="button"
    >
      <HugeiconsIcon aria-hidden icon={ArrowDown01Icon} size={16} />
    </button>
  );
};
