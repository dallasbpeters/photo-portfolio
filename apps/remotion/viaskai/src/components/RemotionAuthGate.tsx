"use client";

import type { ReactNode } from "react";
import type { FormEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdentityApi {
  initialize(options: {
    auto_select: false;
    callback: (response: GoogleCredentialResponse) => void;
    cancel_on_tap_outside: true;
    client_id: string;
  }): void;
  renderButton(
    parent: HTMLElement,
    options: {
      logo_alignment: "left";
      shape: "rectangular";
      size: "large";
      text: "signin_with";
      theme: "outline";
      type: "standard";
      width: number;
    }
  ): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdentityApi } };
  }
}

const GIS_SRC = "https://accounts.google.com/gsi/client";
let gisLoader: Promise<void> | null = null;

const loadGoogleIdentity = (): Promise<void> => {
  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }
  if (gisLoader) {
    return gisLoader;
  }

  gisLoader = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SRC}"]`
    );
    const script = existing ?? document.createElement("script");
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => reject(new Error("Could not load Google sign-in")),
      { once: true }
    );
    if (!existing) {
      script.src = GIS_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  });

  return gisLoader;
};

interface AuthUser {
  email: string;
  id: string;
  role: string;
}

const messageOf = async (response: Response): Promise<string> => {
  const body = (await response.json().catch(() => ({}))) as {
    error?: string;
    message?: string;
  };
  return body.error || body.message || `Sign-in failed (${response.status})`;
};

const saveSession = async (token: string): Promise<AuthUser> => {
  const response = await fetch("/api/remotion-auth/session", {
    body: JSON.stringify({ token }),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  if (!response.ok) {
    throw new Error(await messageOf(response));
  }
  const body = (await response.json()) as { user: AuthUser };
  return body.user;
};

export function RemotionAuthGate({ children }: { children: ReactNode }) {
  const googleButtonRef = useRef<HTMLDivElement>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [googleError, setGoogleError] = useState("");
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  const signInWithGoogle = useCallback(async (credential: string) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/remotion-auth/exchange", {
        body: JSON.stringify({ credential }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!response.ok) {
        throw new Error(await messageOf(response));
      }
      const result = (await response.json()) as { token: string };
      setUser(await saveSession(result.token));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Google sign-in failed");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    let current = true;
    fetch("/api/remotion-auth/session", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          return null;
        }
        return (await response.json()) as { user: AuthUser };
      })
      .then((body) => {
        if (current) {
          setUser(body?.user ?? null);
          setChecking(false);
        }
      })
      .catch(() => {
        if (current) {
          setChecking(false);
        }
      });
    return () => {
      current = false;
    };
  }, []);

  // The button's box exists only on the sign-in screen, which first shows
  // after the session check (and again after signing out). So this runs
  // again whenever that screen appears; with only the client ID as a
  // dependency it ran once, during "Checking sign-in…", found no box, and
  // never drew the Google button.
  const signInShown = !(checking || user);
  useEffect(() => {
    const container = googleButtonRef.current;
    if (!(signInShown && googleClientId && container)) {
      return;
    }

    let live = true;
    loadGoogleIdentity()
      .then(() => {
        if (!live || !googleButtonRef.current) {
          return;
        }
        const google = window.google?.accounts?.id;
        if (!google) {
          throw new Error("Google sign-in is unavailable");
        }
        google.initialize({
          auto_select: false,
          callback: (response) => {
            if (!response.credential) {
              setError("Google did not return a credential");
              return;
            }
            void signInWithGoogle(response.credential);
          },
          cancel_on_tap_outside: true,
          client_id: googleClientId,
        });
        google.renderButton(googleButtonRef.current, {
          logo_alignment: "left",
          shape: "rectangular",
          size: "large",
          text: "signin_with",
          theme: "outline",
          type: "standard",
          width: 320,
        });
      })
      .catch((cause: unknown) => {
        if (live) {
          setGoogleError(
            cause instanceof Error
              ? cause.message
              : "Google sign-in is unavailable"
          );
        }
      });

    return () => {
      live = false;
    };
  }, [googleClientId, signInShown, signInWithGoogle]);

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const credentials = JSON.stringify({ email, password });
      const admin = await fetch("/api/remotion-auth/admin", {
        body: credentials,
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (admin.ok) {
        const result = (await admin.json()) as { token: string };
        setUser(await saveSession(result.token));
        return;
      }
      if (admin.status !== 401) {
        throw new Error(await messageOf(admin));
      }

      const client = await fetch("/api/remotion-auth/client", {
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!client.ok) {
        throw new Error(await messageOf(client));
      }
      const exchanged = await fetch("/api/remotion-auth/exchange", {
        body: JSON.stringify({ clientSession: true }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!exchanged.ok) {
        throw new Error(await messageOf(exchanged));
      }
      const result = (await exchanged.json()) as { token: string };
      setUser(await saveSession(result.token));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't sign in");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    await fetch("/api/remotion-auth/signout", {
      body: "{}",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "POST",
    }).catch(() => undefined);
    await fetch("/api/remotion-auth/session", { method: "DELETE" });
    setUser(null);
  };

  if (checking) {
    return (
      <main className="m-auto max-w-md px-6 py-20 text-foreground">
        Checking sign-in…
      </main>
    );
  }

  if (user) {
    return (
      <>
        <div className="m-auto flex max-w-6xl justify-end px-4 pt-4 text-sm text-foreground">
          <span className="mr-4 self-center">{user.email}</span>
          <button className="underline" onClick={signOut} type="button">
            Sign out
          </button>
        </div>
        {children}
      </>
    );
  }

  return (
    <main className="m-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6 text-foreground">
      <div>
        <h1 className="font-semibold text-2xl">Remotion Studio</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign in with your site or client account to continue.
        </p>
      </div>
      <form className="flex flex-col gap-4" onSubmit={signIn}>
        <label className="flex flex-col gap-2 text-sm">
          Email
          <input
            autoComplete="username"
            className="rounded-geist border border-unfocused-border-color bg-background px-3 py-2"
            onChange={(event) => setEmail(event.currentTarget.value)}
            required
            type="email"
            value={email}
          />
        </label>
        <label className="flex flex-col gap-2 text-sm">
          Password
          <input
            autoComplete="current-password"
            className="rounded-geist border border-unfocused-border-color bg-background px-3 py-2"
            onChange={(event) => setPassword(event.currentTarget.value)}
            required
            type="password"
            value={password}
          />
        </label>
        {error ? (
          <p className="text-sm text-red-500" role="alert">
            {error}
          </p>
        ) : null}
        <button
          className="rounded-geist border border-unfocused-border-color px-4 py-2 font-medium disabled:opacity-50"
          disabled={busy}
          type="submit"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <div aria-hidden className="flex items-center gap-3 text-sm text-muted-foreground">
        <span className="h-px flex-1 bg-unfocused-border-color" />
        <span>or</span>
        <span className="h-px flex-1 bg-unfocused-border-color" />
      </div>
      {googleClientId ? (
        <div className="flex min-h-10 flex-col items-center gap-2">
          <div ref={googleButtonRef} />
          {googleError ? (
            <p className="text-sm text-red-500" role="status">
              {googleError}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground" role="status">
          Google sign-in is not configured for this deployment.
        </p>
      )}
    </main>
  );
}
