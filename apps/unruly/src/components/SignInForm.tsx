"use client";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { KitLogo } from "./kit/KitLogo";
import { LoginBackdrop } from "./LoginBackdrop";
import "./SignIn.css";

/** Sign in, or make an account with a company email. */
export function SignInForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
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
    router.replace("/wire");
    router.refresh();
  };

  return (
    <main className="sign-in">
      <form className="sign-in__card" onSubmit={submit}>
        <KitLogo className="sign-in__logo" />
        <h1 className="heading">
          {mode === "in" ? "Sign in" : "Make an account"}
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
          Work email
          <input
            autoComplete="email"
            className="input input-primary"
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
        {error ? (
          <p className="sign-in__error" role="alert">
            {error}
          </p>
        ) : null}
        <button className="button button-primary" disabled={busy} type="submit">
          {mode === "in" ? "Sign in" : "Make my account"}
        </button>
        <button
          className="button button-teritiary"
          onClick={() => {
            setMode(mode === "in" ? "up" : "in");
            setError(null);
          }}
          type="button"
        >
          {mode === "in"
            ? "New here? Make an account"
            : "Have an account? Sign in"}
        </button>
      </form>
      <div className="sign-in__art">
        <LoginBackdrop />
      </div>
    </main>
  );
}
