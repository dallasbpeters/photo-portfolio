import type { FeedbackUser } from "../../config/webFeedback";
import { FEEDBACK_MESSAGE } from "../../config/webFeedbackMessage";

/**
 * Signing in from a client's website: a popup on the site
 * (app/feedback/sign-in) signs the client in and posts the widget's token
 * back. Only a message from the site's own address is taken.
 */

const storageKey = (key: string) => `dp-feedback:${key}`;

/** The token for this project, kept in this website's storage. */
export const tokenStore = (key: string) => {
  let memory: string | null = null;
  return {
    get: (): string | null => {
      try {
        return localStorage.getItem(storageKey(key)) ?? memory;
      } catch {
        return memory;
      }
    },
    set: (token: string | null) => {
      memory = token;
      try {
        if (token) {
          localStorage.setItem(storageKey(key), token);
        } else {
          localStorage.removeItem(storageKey(key));
        }
      } catch {
        // Storage refused (a private window): the token lives in memory.
      }
    },
  };
};

const WIDTH = 440;
const HEIGHT = 640;

/**
 * Opens the sign-in popup and waits for its token. Resolves null when the
 * popup is closed without signing in, or could not open.
 */
export const signInWithPopup = (
  base: string,
  key: string
): Promise<{ token: string; user: FeedbackUser } | null> => {
  const url = new URL("/feedback/sign-in", base);
  url.searchParams.set("key", key);
  url.searchParams.set("origin", window.location.origin);
  const left = window.screenX + (window.outerWidth - WIDTH) / 2;
  const top = window.screenY + (window.outerHeight - HEIGHT) / 2;
  const popup = window.open(
    url.toString(),
    "dp-feedback-sign-in",
    `popup,width=${WIDTH},height=${HEIGHT},left=${Math.round(left)},top=${Math.round(top)}`
  );
  if (!popup) {
    return Promise.resolve(null);
  }
  const siteOrigin = new URL(base).origin;
  return new Promise((resolve) => {
    let settled = false;
    const done = (value: { token: string; user: FeedbackUser } | null) => {
      if (settled) {
        return;
      }
      settled = true;
      window.removeEventListener("message", onMessage);
      window.clearInterval(watch);
      resolve(value);
    };
    const onMessage = (event: MessageEvent) => {
      const data = event.data as
        | { token?: unknown; type?: unknown; user?: FeedbackUser }
        | undefined;
      if (
        event.origin !== siteOrigin ||
        data?.type !== FEEDBACK_MESSAGE ||
        typeof data.token !== "string" ||
        !data.user
      ) {
        return;
      }
      done({ token: data.token, user: data.user });
    };
    window.addEventListener("message", onMessage);
    const watch = window.setInterval(() => {
      // The popup posts, then closes: its message may still be on its way.
      if (popup.closed) {
        window.clearInterval(watch);
        window.setTimeout(() => done(null), 600);
      }
    }, 500);
  });
};
