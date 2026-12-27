import { apiBase } from "./portfolioService";

/**
 * Client sign-in with Better Auth (api/_lib/clientAuth.ts): email and
 * password, or a link by email, then its session swapped for the site's own
 * token, as Neon's Google sign-in is (api/auth/google.ts). Cookies ride
 * along: Better Auth keeps its session in one, on this site's address.
 */

const route = (path: string) => `${apiBase()}/api/client-auth/${path}`;

const json = { "Content-Type": "application/json" };

/** The clients' own page, never the admin (SharedPage.tsx). */
const sharedPage = () => `${window.location.origin}/shared`;

/** Better Auth's answer to a wrong email and password pair. */
const WRONG_PAIR = /invalid (email|password)/i;

/** Kept in step with Better Auth's default minPasswordLength. */
export const CLIENT_MIN_PASSWORD = 8;

/** A POST to Better Auth, its error message thrown as the Error. */
const post = async (
  path: string,
  body: Record<string, unknown>,
  fallback: string
): Promise<void> => {
  const res = await fetch(route(path), {
    body: JSON.stringify(body),
    credentials: "include",
    headers: json,
    method: "POST",
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as {
      message?: string;
    };
    throw new Error(data.message || `${fallback} (${res.status})`);
  }
};

export const clientAuthApi = {
  /**
   * Emails a one-time sign-in link, if the address has an account. The link
   * lands on the clients' page, or on `returnTo` (this site's own address).
   */
  emailLink: async (email: string, returnTo?: string): Promise<void> => {
    const res = await fetch(route("sign-in/magic-link"), {
      body: JSON.stringify({
        callbackURL: returnTo ?? sharedPage(),
        email: email.trim().toLowerCase(),
      }),
      credentials: "include",
      headers: json,
      method: "POST",
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
      };
      throw new Error(data.message || `Couldn't send the link (${res.status})`);
    }
  },

  /** The site's token for a client signed in with a link, or null for none. */
  exchange: async (): Promise<string | null> => {
    const res = await fetch(`${apiBase()}/api/auth/google`, {
      body: JSON.stringify({ clientSession: true }),
      credentials: "include",
      headers: json,
      method: "POST",
    });
    if (res.status === 401) {
      return null;
    }
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      token?: string;
    };
    if (!(res.ok && data.token)) {
      throw new Error(data.error || `Sign-in failed (${res.status})`);
    }
    return data.token;
  },

  /**
   * Whether the signed-in client has chosen a password. Null when it can't
   * tell (no Better Auth session, say): the portal then asks nothing.
   */
  hasPassword: async (): Promise<boolean | null> => {
    const res = await fetch(route("client-password/status"), {
      credentials: "include",
    }).catch(() => null);
    if (!res?.ok) {
      return null;
    }
    const data = (await res.json().catch(() => ({}))) as {
      hasPassword?: unknown;
    };
    return typeof data.hasPassword === "boolean" ? data.hasPassword : null;
  },

  /**
   * Emails a link to choose a new password, if the address has an account.
   * The link lands on the clients' page with ?token=, or on `returnTo`.
   */
  requestReset: (email: string, returnTo?: string): Promise<void> =>
    post(
      "request-password-reset",
      {
        email: email.trim().toLowerCase(),
        redirectTo: returnTo ?? sharedPage(),
      },
      "Couldn't send the email"
    ),

  /** Chooses a new password with the token from that email's link. */
  resetPassword: (token: string, newPassword: string): Promise<void> =>
    post(
      "reset-password",
      { newPassword, token },
      "Couldn't change your password"
    ),

  /** Sets the signed-in client's first password (clientPassword.ts). */
  setPassword: (newPassword: string): Promise<void> =>
    post("client-password/set", { newPassword }, "Couldn't save your password"),
  /** Signs in with email and password: Better Auth's session, in a cookie. */
  signIn: (email: string, password: string): Promise<void> =>
    post(
      "sign-in/email",
      { email: email.trim().toLowerCase(), password, rememberMe: true },
      "Couldn't sign you in"
    ).catch((err: unknown) => {
      // Better Auth's own words for a wrong pair are terse; say what to do.
      const msg = err instanceof Error ? err.message : "";
      if (WRONG_PAIR.test(msg)) {
        throw new Error(
          "That email and password don't match. Try again, or use “Forgot your password?”."
        );
      }
      throw err;
    }),

  /** Ends the Better Auth session too, so signing out means signed out. */
  signOut: async (): Promise<void> => {
    await fetch(route("sign-out"), {
      body: "{}",
      credentials: "include",
      headers: json,
      method: "POST",
    }).catch(() => undefined);
  },
};
