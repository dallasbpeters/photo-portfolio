import { apiBase } from "./portfolioService";

/**
 * Client sign-in with Better Auth (api/_lib/clientAuth.ts): a link by email,
 * then its session swapped for the site's own token, as Neon's Google sign-in
 * is (api/auth/google.ts). Cookies ride along: Better Auth keeps its session
 * in one, on this site's address.
 */

const route = (path: string) => `${apiBase()}/api/client-auth/${path}`;

const json = { "Content-Type": "application/json" };

export const clientAuthApi = {
  /** Emails a one-time sign-in link, if the address has an account. */
  emailLink: async (email: string): Promise<void> => {
    const res = await fetch(route("sign-in/magic-link"), {
      body: JSON.stringify({
        // The clients' own page, never the admin (SharedPage.tsx).
        callbackURL: `${window.location.origin}/shared`,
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
