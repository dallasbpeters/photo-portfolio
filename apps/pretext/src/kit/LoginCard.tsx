import { type FormEvent, type ReactNode, useId, useState } from "react";
import { Card } from "./Card";
import "./LoginCard.css";
import { Button } from "../kit/Button";
import { PasswordReveal } from "./Input";

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface LoginCardProps {
  className?: string;
  defaultEmail?: string;
  /** Shown under the fields when sign-in failed. */
  error?: ReactNode;
  forgotLabel?: string;
  onForgotPassword?: () => void;
  onSubmit?: (credentials: LoginCredentials) => void;
  submitLabel?: string;
  /** Disables the submit button while a sign-in is in flight. */
  submitting?: boolean;
  title?: ReactNode;
}

function MailIcon() {
  return (
    <svg
      aria-hidden="true"
      className="login-card__field-icon"
      fill="none"
      height={16}
      viewBox="0 0 24 24"
      width={16}
    >
      <path
        d="M18.5 14L18.7579 14.697C19.0961 15.611 19.2652 16.068 19.5986 16.4014C19.932 16.7348 20.389 16.9039 21.303 17.2421L22 17.5L21.303 17.7579C20.389 18.0961 19.932 18.2652 19.5986 18.5986C19.2652 18.932 19.0961 19.389 18.7579 20.303L18.5 21L18.2421 20.303C17.9039 19.389 17.7348 18.932 17.4014 18.5986C17.068 18.2652 16.611 18.0961 15.697 17.7579L15 17.5L15.697 17.2421C16.611 16.9039 17.068 16.7348 17.4014 16.4014C17.7348 16.068 17.9039 15.611 18.2421 14.697L18.5 14Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M22 13V5C22 3.89543 21.1046 3 20 3H4C2.89543 3 2 3.89543 2 5V18C2 19.1046 2.89543 20 4 20H13"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M2 6L11.1056 10.7784C11.6686 11.0739 12.3314 11.0739 12.8944 10.7784L22 6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg
      aria-hidden="true"
      className="login-card__field-icon"
      fill="none"
      height={16}
      viewBox="0 0 24 24"
      width={16}
    >
      <path
        d="M12 16V14"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M5 15C5 11.134 8.13401 8 12 8C15.866 8 19 11.134 19 15C19 18.866 15.866 22 12 22C8.13401 22 5 18.866 5 15Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M16.5 9.5V6.5C16.5 4.01472 14.4853 2 12 2C9.51472 2 7.5 4.01472 7.5 6.5V9.5"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

/** "Card · Sign in to Pretext": the sign-in card variant with a working form. */
export function LoginCard({
  className,
  defaultEmail = "",
  error,
  forgotLabel = "Forgot Password?",
  onForgotPassword,
  onSubmit,
  submitLabel = "Sign In",
  submitting = false,
  title = "Sign in to Pretext",
}: LoginCardProps) {
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit?.({ email, password });
  };

  return (
    <Card className={className} title={title} variant="sign-in">
      <form className="login-card__form" noValidate onSubmit={handleSubmit}>
        <div className="login-card__fields">
          <label className="login-card__label" htmlFor={`${id}-email`}>
            Email Address
          </label>
          <span className="login-card__field">
            <MailIcon />
            <input
              autoComplete="email"
              className="login-card__input"
              id={`${id}-email`}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter your email address"
              type="email"
              value={email}
            />
          </span>
          <label className="login-card__label" htmlFor={`${id}-password`}>
            Password
          </label>
          <span className="login-card__field">
            <LockIcon />
            <input
              autoComplete="current-password"
              className="login-card__input"
              id={`${id}-password`}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              type={revealed ? "text" : "password"}
              value={password}
            />
            <PasswordReveal
              onToggle={() => setRevealed((was) => !was)}
              revealed={revealed}
            />
          </span>
          {error ? (
            <p className="login-card__error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
        <div className="login-card__actions">
          {/* While signing in, a small turning ring beside the words says
              the button is still working, not stuck. */}
          <Button
            aria-busy={submitting || undefined}
            disabled={submitting}
            leadingIcon={
              submitting ? (
                <span aria-hidden="true" className="login-card__spinner" />
              ) : undefined
            }
            type="submit"
            variant="primary"
          >
            {submitLabel}
          </Button>
          <button
            className="login-card__link"
            onClick={onForgotPassword}
            type="button"
          >
            {forgotLabel}
          </button>
        </div>
      </form>
    </Card>
  );
}
