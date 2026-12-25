/**
 * Why an upload cannot start, or why the signing handler turned it away, in
 * words a person can act on.
 *
 * The blob helper posts the session token to /api/upload itself and, when the
 * handler answers 401, throws only "Failed to retrieve the client token": the
 * handler's own reason is thrown away. A sign-in lasts seven days, so the
 * usual cause is a token that ran out while the board stayed open. That is
 * checked here before anything is sent, from the token's own expiry.
 */

export const SIGN_IN_AGAIN = "Your sign-in ran out. Sign in again to upload";

const UNAUTHORIZED = /unauthor/i;
const CLIENT_TOKEN = /client token/i;

/** The token's expiry, in milliseconds, or null when it carries none. */
const expiryOf = (token: string): number | null => {
  try {
    const [, payload] = token.split(".");
    if (!payload) {
      return null;
    }
    const claims = JSON.parse(
      atob(payload.replace(/-/g, "+").replace(/_/g, "/"))
    ) as { exp?: unknown };
    return typeof claims.exp === "number" ? claims.exp * 1000 : null;
  } catch {
    return null;
  }
};

/** A message when the token cannot sign an upload, or null when it can. */
export const sessionProblem = (
  token: string | null,
  now = Date.now()
): string | null => {
  if (!token) {
    return SIGN_IN_AGAIN;
  }
  const expiry = expiryOf(token);
  return expiry !== null && expiry <= now ? SIGN_IN_AGAIN : null;
};

/**
 * The error to show for a failed upload. The type is checked before the
 * upload starts, so a refused token is the one thing the handler turns away:
 * its vague "client token" message means the sign-in was not accepted.
 */
export const uploadFailure = (err: unknown): Error => {
  const message = err instanceof Error ? err.message : "Upload failed";
  const refused = UNAUTHORIZED.test(message) || CLIENT_TOKEN.test(message);
  return new Error(refused ? SIGN_IN_AGAIN : `Upload failed: ${message}`, {
    cause: err,
  });
};
