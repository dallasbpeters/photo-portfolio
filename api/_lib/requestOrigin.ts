import type { VercelRequest } from "@vercel/node";

/**
 * The site the request came to, as "https://host": where a network's
 * sign-in sends the browser back to. Read from the request's own host, not
 * from anything in its body, so a link can't be made to send someone
 * somewhere else.
 */
const first = (v: string | string[] | undefined): string =>
  (Array.isArray(v) ? v[0] : v)?.split(",")[0]?.trim() ?? "";

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export const originOf = (req: VercelRequest): string => {
  const host =
    first(req.headers["x-forwarded-host"]) || first(req.headers.host);
  const proto =
    first(req.headers["x-forwarded-proto"]) ||
    (LOCAL.test(host) ? "http" : "https");
  return `${proto}://${host}`;
};
