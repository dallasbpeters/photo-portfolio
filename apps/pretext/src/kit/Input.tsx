import type * as React from "react";
import { useId, useState } from "react";
import { Text } from "./Text";
import "./Input.css";

export const INPUT_VARIANTS = [
  "search",
  "email",
  "password",
  "text-field",
] as const;

export type InputVariant = (typeof INPUT_VARIANTS)[number];

export interface InputProps
  extends Omit<React.ComponentProps<"input">, "size" | "type"> {
  /** Class for the outer element (the bordered box, or the field group when a label or message shows). */
  className?: string;
  /** Shown under the field. Linked with aria-describedby. */
  description?: React.ReactNode;
  /** Error message. Marks the field invalid and replaces the description. */
  error?: React.ReactNode;
  /** Overrides the variant's leading icon. Pass `false` for none. */
  icon?: React.ReactNode | false;
  /** Accessible name. Rendered visibly when `showLabel` is set, otherwise as aria-label. */
  label: string;
  /** Convenience change handler that receives the string value. */
  onValueChange?: (value: string) => void;
  showLabel?: boolean;
  /** Defaults from the variant: search, email, password, text. */
  type?: React.HTMLInputTypeAttribute;
  variant?: InputVariant;
}

const DEFAULT_TYPE: Record<InputVariant, React.HTMLInputTypeAttribute> = {
  email: "email",
  password: "password",
  search: "search",
  "text-field": "text",
};

const DEFAULT_PLACEHOLDER: Record<InputVariant, string | undefined> = {
  email: "Enter your email address",
  password: "Enter your password",
  search: "Search",
  "text-field": undefined,
};

const DEFAULT_AUTOCOMPLETE: Record<InputVariant, string | undefined> = {
  email: "email",
  password: "current-password",
  search: "off",
  "text-field": undefined,
};

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      className="input__icon"
      fill="none"
      height={16}
      viewBox="0 0 24 24"
      width={16}
    >
      <path
        d="M17 17L21 21"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function variantIcon(variant: InputVariant): React.ReactNode {
  if (variant === "search") {
    return <SearchIcon />;
  }
  return null;
}

function joinClasses(...names: (string | false | null | undefined)[]) {
  return names.filter(Boolean).join(" ");
}

function boxClassName(
  variant: InputVariant,
  error: React.ReactNode,
  disabled: boolean | undefined,
  className: string | undefined,
  wrapped: boolean
) {
  return joinClasses(
    "input",
    `input--${variant}`,
    error ? "input--invalid" : null,
    disabled ? "input--disabled" : null,
    wrapped ? null : className
  );
}

function renderMessage(
  messageId: string,
  message: React.ReactNode,
  error: React.ReactNode
) {
  return (
    <p
      className={joinClasses(
        "input-field__message",
        error ? "input-field__message--error" : null
      )}
      id={messageId}
      role={error ? "alert" : undefined}
    >
      {message}
    </p>
  );
}

/**
 * Shows or hides a password: a labelled button, not an icon, and a target
 * large enough to hit without aiming.
 */
export function PasswordReveal({
  onToggle,
  revealed,
}: {
  onToggle: () => void;
  revealed: boolean;
}) {
  return (
    <button
      aria-label={revealed ? "Hide password" : "Show password"}
      aria-pressed={revealed}
      className="input__reveal"
      onClick={(event) => {
        event.preventDefault();
        onToggle();
      }}
      type="button"
    >
      {revealed ? "Hide" : "Show"}
    </button>
  );
}

/** Text input, from the brand kit. One component for every Input variant. */
export function Input({
  autoComplete,
  className,
  description,
  disabled,
  error,
  icon,
  id,
  label,
  onChange,
  onValueChange,
  placeholder,
  showLabel = false,
  type,
  variant = "search",
  ...rest
}: InputProps) {
  const generatedId = useId();
  const [revealed, setRevealed] = useState(false);
  const isPassword = (type ?? DEFAULT_TYPE[variant]) === "password";
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;
  const message = error ?? description;
  const hasMessage = message !== undefined && message !== null;
  const leadingIcon = icon === undefined ? variantIcon(variant) : icon;

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    onChange?.(event);
    onValueChange?.(event.currentTarget.value);
  };

  const box = (
    <label
      className={boxClassName(
        variant,
        error,
        disabled,
        className,
        showLabel || hasMessage
      )}
    >
      {leadingIcon || null}
      <input
        {...rest}
        aria-describedby={hasMessage ? messageId : rest["aria-describedby"]}
        aria-invalid={error ? true : rest["aria-invalid"]}
        aria-label={showLabel ? undefined : label}
        autoComplete={autoComplete ?? DEFAULT_AUTOCOMPLETE[variant]}
        className="input__field"
        disabled={disabled}
        id={inputId}
        onChange={handleChange}
        placeholder={placeholder ?? DEFAULT_PLACEHOLDER[variant]}
        type={isPassword && revealed ? "text" : (type ?? DEFAULT_TYPE[variant])}
      />
      {isPassword ? (
        <PasswordReveal
          onToggle={() => setRevealed((was) => !was)}
          revealed={revealed}
        />
      ) : null}
    </label>
  );

  if (!(showLabel || hasMessage)) {
    return box;
  }

  return (
    <div className={joinClasses("input-field", className)}>
      {showLabel ? (
        <Text as="label" htmlFor={inputId} variant="label">
          {label}
        </Text>
      ) : null}
      {box}
      {hasMessage ? renderMessage(messageId, message, error) : null}
    </div>
  );
}
