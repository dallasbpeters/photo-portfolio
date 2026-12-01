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
