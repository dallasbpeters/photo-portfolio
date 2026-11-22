import { KNOWN_APPS, type ReviewApp } from "../../config/reviewApp.js";

/**
 * Keeps a demo app's sign-in password the same as its review's password.
 *
 * When a review's password is saved, the review site sends it to the app the
 * review shows, which sets its demo accounts to match. The secret
 * (REVIEW_APP_SYNC_SECRET) only ever goes to a known demo app — never to an
 * address typed into the editor, which could be anyone's.
 */

export type AppPasswordSync = "synced" | "failed";

const SYNC_TIMEOUT_MS = 8000;
const SYNC_ORIGINS = new Set(KNOWN_APPS.map((app) => new URL(app.url).origin));

/** Where the app takes its password, or null when it isn't a known app. */
export const syncTarget = (app: ReviewApp | undefined): string | null => {
  if (!app) {
    return null;
  }
  const { origin } = new URL(app.url);
  return SYNC_ORIGINS.has(origin) ? `${origin}/api/sync-password` : null;
};

/** Undefined when there is nothing to sync, else whether it worked. */
export const syncAppPassword = async (
  app: ReviewApp | undefined,
  password: string,
  secret = process.env.REVIEW_APP_SYNC_SECRET?.trim(),
  send: typeof fetch = fetch
): Promise<AppPasswordSync | undefined> => {
  const target = syncTarget(app);
  if (!(target && secret && password)) {
    return;
  }
  try {
    const res = await send(target, {
      body: JSON.stringify({ password }),
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      method: "POST",
      signal: AbortSignal.timeout(SYNC_TIMEOUT_MS),
    });
    const body = (await res.json().catch(() => ({}))) as { updated?: number };
    return res.ok && (body.updated ?? 0) > 0 ? "synced" : "failed";
  } catch (e) {
    console.error("[review app password sync]", e);
    return "failed";
  }
};
