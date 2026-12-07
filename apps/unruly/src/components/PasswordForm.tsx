"use client";
import { type FormEvent, type ReactNode, useState } from "react";
import { Button } from "@/components/kit/Button";
import { authClient } from "@/lib/auth-client";
import { LoginBackdrop } from "./LoginBackdrop";
import "./SignIn.css";

/**
 * The two halves of a password link, in the sign-in page's layout: asking
 * for a link by email ("forgot"), and choosing the password the link
 * allows ("set") — for a reset, and for an invite from an admin.
 */

const FORGOT_DONE =
  "If that email has an account, a link is on its way. It works for 3 days.";
const BAD_LINK =
  "This link has expired or was already used. Ask for a new one below.";

function ForgotFields() {
  return (
    <label className="field">
      Work email
      <input
        autoComplete="email"
        className="input input-primary"
        name="email"
        required
        type="email"
      />
    </label>
  );
}

function SetFields() {
  return (
    <label className="field">
      New password
      <input
        autoComplete="new-password"
        className="input input-primary"
        minLength={10}
        name="password"
        required
        type="password"
      />
      <span className="field__hint">At least 10 characters.</span>
    </label>
  );
}

export function PasswordForm({
  logo,
  mode,
  token,
}: {
  logo: ReactNode;
  mode: "forgot" | "set";
  /** From the link, on the set page; null when the link was bad. */
  token?: string | null;
}) {
  const badLink = mode === "set" && !token;
  const [error, setError] = useState<string | null>(badLink ? BAD_LINK : null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    const result =
      mode === "forgot"
        ? await authClient.requestPasswordReset({
            email: String(form.get("email") ?? "").trim(),
            redirectTo: "/set-password",
          })
        : await authClient.resetPassword({
            newPassword: String(form.get("password") ?? ""),
            token: token ?? "",
          });
    setBusy(false);
    if (result.error) {
      setError(result.error.message ?? "That didn't work. Try again.");
      return;
    }
    setDone(
      mode === "forgot" ? FORGOT_DONE : "Your password is set. Sign in with it."
    );
  };

  const showForm = !(done || badLink);
  return (
    <main className="sign-in">
      <form className="sign-in__card" onSubmit={submit}>
        {logo}
        <h1 className="heading">
          {mode === "forgot" ? "Forgot your password?" : "Set your password"}
        </h1>
        {showForm && mode === "forgot" ? <ForgotFields /> : null}
        {showForm && mode === "set" ? <SetFields /> : null}
        {done ? <p className="hint">{done}</p> : null}
        {error ? (
          <p className="account__error" role="alert">
            {error}
          </p>
        ) : null}
        {showForm ? (
          <Button disabled={busy} type="submit" variant="primary">
            {mode === "forgot" ? "Email me a link" : "Set my password"}
          </Button>
        ) : null}
        {badLink ? (
          <Button href="/forgot-password" variant="primary">
            Get a new link
          </Button>
        ) : null}
        <Button href="/sign-in" variant={done ? "primary" : "teritiary"}>
          Back to sign in
        </Button>
      </form>
      <div className="sign-in__art">
        <LoginBackdrop />
      </div>
    </main>
  );
}
