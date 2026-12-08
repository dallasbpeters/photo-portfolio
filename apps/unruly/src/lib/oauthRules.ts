/**
 * The plain rules of the Claude connector's sign-in (OAuth 2.1 with PKCE),
 * kept apart from the database so they can be tested on their own.
 */

/** Bytes as base64url, no padding: how PKCE and tokens are written. */
export const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

export const sha256 = async (text: string): Promise<Uint8Array> =>
  new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
  );

/** How a code or token is kept: its SHA-256, as base64url. */
export const hashOf = async (secret: string) => base64url(await sha256(secret));

/** A new random secret: 32 bytes, base64url. */
export const newSecret = () =>
  base64url(crypto.getRandomValues(new Uint8Array(32)));

/** PKCE's S256 check: the verifier's SHA-256 is the challenge. */
export const pkceMatches = async (verifier: string, challenge: string) =>
  verifier.length >= 43 &&
  verifier.length <= 128 &&
  (await hashOf(verifier)) === challenge;

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * May an app register this return address? Any https address, or a
 * loopback one (a desktop app listening on this computer). Nothing else:
 * a code must never be sent somewhere in the clear.
 */
export const redirectAllowed = (uri: string): boolean => {
  if (!URL.canParse(uri)) {
    return false;
  }
  const url = new URL(uri);
  if (url.hash) {
    return false;
  }
  if (url.protocol === "https:") {
    return true;
  }
  return url.protocol === "http:" && LOOPBACK.has(url.hostname);
};

/**
 * Is `asked` one of the registered return addresses? Exactly, except that a
 * loopback address may use any port (RFC 8252 §7.3): a desktop app picks a
 * free one each time.
 */
export const redirectMatches = (asked: string, registered: string[]) => {
  if (registered.includes(asked)) {
    return true;
  }
  if (!URL.canParse(asked)) {
    return false;
  }
  const a = new URL(asked);
  if (!(a.protocol === "http:" && LOOPBACK.has(a.hostname))) {
    return false;
  }
  return registered.some((r) => {
    if (!URL.canParse(r)) {
      return false;
    }
    const b = new URL(r);
    return (
      b.protocol === a.protocol &&
      b.hostname === a.hostname &&
      b.pathname === a.pathname
    );
  });
};
