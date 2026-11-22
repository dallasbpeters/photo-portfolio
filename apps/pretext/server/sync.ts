import { timingSafeEqual } from "node:crypto";

/**
 * Sets the demo accounts' password from the review site, so a reviewer signs
 * in to the app with the password their review email gave them.
 *
 * Guarded by a shared secret (PRETEXT_SYNC_SECRET, the same value as the
 * review site's REVIEW_APP_SYNC_SECRET). It only ever changes the accounts
 * listed in PRETEXT_DEMO_EMAILS, so the secret cannot reach anyone else's.
 */

const MIN_PASSWORD = 4;
const MAX_PASSWORD = 200;

export const demoEmails = (raw: string | undefined): string[] =>
  (raw ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

export const secretMatches = (
  header: string | null,
  secret: string | undefined
): boolean => {
  if (!(secret && header?.startsWith("Bearer "))) {
    return false;
  }
  const given = Buffer.from(header.slice("Bearer ".length));
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
};

export const passwordFrom = (body: unknown): string | null => {
  const password =
    body && typeof body === "object"
      ? (body as { password?: unknown }).password
      : undefined;
  return typeof password === "string" &&
    password.length >= MIN_PASSWORD &&
    password.length <= MAX_PASSWORD
    ? password
    : null;
};
