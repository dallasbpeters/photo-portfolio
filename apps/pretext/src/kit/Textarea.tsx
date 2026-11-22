import type * as React from "react";
import { useId } from "react";
import { Text } from "./Text";
import "./Textarea.css";

export const TEXTAREA_VARIANTS = ["primary"] as const;

export type TextareaVariant = (typeof TEXTAREA_VARIANTS)[number];

export interface TextareaProps extends React.ComponentProps<"textarea"> {
  /** Shown under the field. Linked with aria-describedby. */
  description?: React.ReactNode;
  /** Error message. Marks the field invalid and replaces the description. */
  error?: React.ReactNode;
  /** Accessible name. Rendered visibly when `showLabel` is set, otherwise as aria-label. */
  label: string;
  /** Convenience change handler that receives the string value. */
  onValueChange?: (value: string) => void;
  showLabel?: boolean;
  variant?: TextareaVariant;
}

/** Text area, from the brand kit ("Text area · Enter your message"). */
export function Textarea({
  className,
  description,
  error,
  id,
  label,
  onChange,
  onValueChange,
  placeholder = "Enter your message",
  rows = 4,
  showLabel = false,
  variant = "primary",
  ...rest
}: TextareaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const messageId = `${fieldId}-message`;
  const message = error ?? description;
  const hasMessage = message !== undefined && message !== null;

  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChange?.(event);
    onValueChange?.(event.currentTarget.value);
  };

  const field = (
    <textarea
      {...rest}
      aria-describedby={hasMessage ? messageId : rest["aria-describedby"]}
      aria-invalid={error ? true : rest["aria-invalid"]}
      aria-label={showLabel ? undefined : label}
      className={[
        "textarea",
        `textarea--${variant}`,
        showLabel || hasMessage ? null : className,
      ]
        .filter(Boolean)
        .join(" ")}
      id={fieldId}
      onChange={handleChange}
      placeholder={placeholder}
      rows={rows}
    />
  );

  if (!(showLabel || hasMessage)) {
    return field;
  }

  return (
    <div className={["textarea-field", className].filter(Boolean).join(" ")}>
      {showLabel ? (
        <Text as="label" htmlFor={fieldId} variant="label">
          {label}
        </Text>
      ) : null}
      {field}
      {hasMessage ? (
        <p
          className={[
            "textarea-field__message",
            error ? "textarea-field__message--error" : null,
          ]
            .filter(Boolean)
            .join(" ")}
          id={messageId}
          role={error ? "alert" : undefined}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
