"use client";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { type FormEvent, type ReactNode, useState } from "react";
import { joinTeam } from "@/app/team-actions";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import { authClient } from "@/lib/auth-client";

/**
 * Signing in, or making an account: the same form on the sign-in page and
 * the marketing sign-up page, each linking to the other. Signing up with a
 * team's sign-up code joins that team; without one, /start comes next.
 */
export function AccountForm({
  className,
  code = "",
  email: invited = "",
  logo,
  mode,
  next = "/wire",
}: {
  className: string;
  /** From an invite's link: the sign-up code, filled in. */
  code?: string;
  /** From an invite's link: the address it was sent to. */
  email?: string;
  logo?: ReactNode;
  mode: "in" | "up";
  /** Where to go once signed in: a page here, checked by the server. */
  next?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    const signUpCode = String(form.get("code") ?? "").trim();
    setBusy(true);
    setError(null);
    const result =
      mode === "in"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({
            email,
            name: name || email,
            password,
          });
    setBusy(false);
    if (result.error) {
      setError(result.error.message ?? "That didn't work. Try again.");
      return;
    }
    // Link this browser's anonymous history to the account's stable id; email
    // and name are person properties, never event properties.
    const person = result.data?.user;
    if (person?.id) {
      posthog.identify(person.id, { email: person.email, name: person.name });
    }
    posthog.capture(mode === "in" ? "user_signed_in" : "user_signed_up");
    if (mode === "up" && signUpCode) {
      const joined = await joinTeam(signUpCode);
      if (joined.error) {
        // The account is made; /start says why and lets them try again.
        router.replace(`/start?code=${encodeURIComponent(signUpCode)}`);
        router.refresh();
        return;
      }
    }
    router.replace(next);
    router.refresh();
  };

  return (
    <form className={className} onSubmit={submit}>
      {logo}
      <h1 className="heading">
        {mode === "in" ? "Sign in" : "Make your account"}
      </h1>
      {mode === "up" ? (
        <label className="field">
          Your name
          <input
            autoComplete="name"
            className="input input-primary"
            name="name"
            required
          />
        </label>
      ) : null}
      <label className="field">
        Email
        <input
          autoComplete="email"
          className="input input-primary"
          defaultValue={invited}
          name="email"
          required
          type="email"
        />
      </label>
      <label className="field">
        Password
        <input
          autoComplete={mode === "in" ? "current-password" : "new-password"}
          className="input input-primary"
          minLength={10}
          name="password"
          required
          type="password"
        />
        {mode === "up" ? (
          <span className="field__hint">At least 10 characters.</span>
        ) : null}
      </label>
      {mode === "up" ? (
        <label className="field">
          Sign-up code (if you were invited)
          <input
            autoCapitalize="characters"
            autoComplete="one-time-code"
            className="input input-primary"
            defaultValue={code}
            name="code"
            spellCheck={false}
          />
        </label>
      ) : null}
      {mode === "in" ? (
        <Button href="/forgot-password" size="small" variant="teritiary">
          Forgot your password?
        </Button>
      ) : null}
      {mode === "up" ? (
        <p className="field__hint">
          By making an account you agree to the{" "}
          <a href="/terms">Terms of Service</a> and the{" "}
          <a href="/privacy">Privacy Policy</a>.
        </p>
      ) : null}
      {error ? <Alert variant="danger">{error}</Alert> : null}
      <Button disabled={busy} type="submit" variant="primary">
        {mode === "in" ? "Sign in" : "Make my account"}
      </Button>
      <Button
        href={
          mode === "in"
            ? "/sign-up"
            : `/sign-in${next === "/wire" ? "" : `?next=${encodeURIComponent(next)}`}`
        }
        variant="teritiary"
      >
        {mode === "in"
          ? "New here? Make an account"
          : "Have an account? Sign in"}
      </Button>
    </form>
  );
}
