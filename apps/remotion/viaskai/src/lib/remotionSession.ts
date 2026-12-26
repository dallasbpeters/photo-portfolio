export const REMOTION_SESSION_COOKIE = "viaskai_remotion_session";

export const remotionSessionToken = (header: string | null): string | null => {
  const entry = header
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${REMOTION_SESSION_COOKIE}=`));
  return entry
    ? decodeURIComponent(entry.slice(REMOTION_SESSION_COOKIE.length + 1))
    : null;
};

/**
 * The site that signs people in. www, because dallaspeters.com redirects
 * there, and a server fetch drops the Authorization and Cookie headers when
 * a redirect changes host: every sign-in then looked invalid.
 */
export const remotionAuthOrigin = (): string =>
  (process.env.REMOTION_AUTH_ORIGIN ?? "https://www.dallaspeters.com").replace(
    /\/$/,
    ""
  );

const MAX_HOPS = 3;

/** The site's own hosts: dallaspeters.com and its subdomains. */
const sameSite = (from: URL, to: URL) => {
  const root = (host: string) => host.replace(/^www\./, "");
  return (
    to.protocol === "https:" &&
    (root(to.hostname) === root(from.hostname) ||
      to.hostname.endsWith(`.${root(from.hostname)}`))
  );
};

/**
 * A request to the sign-in site that keeps its headers through the site's
 * own redirects (dallaspeters.com to www), which fetch would strip. A
 * redirect to any other host is not followed. 301/302/303 turn a POST into
 * a GET, as browsers do; 307/308 keep it.
 */
export const authFetch = async (
  path: string,
  init: RequestInit = {}
): Promise<Response> => {
  let url = new URL(path, `${remotionAuthOrigin()}/`);
  let request: RequestInit = { ...init, redirect: "manual" };
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    const response = await fetch(url, request);
    const location = response.headers.get("location");
    if (!(response.status >= 300 && response.status < 400 && location)) {
      return response;
    }
    const next = new URL(location, url);
    if (!sameSite(url, next) || hop === MAX_HOPS) {
      return response;
    }
    if (response.status !== 307 && response.status !== 308) {
      request = { ...request, body: undefined, method: "GET" };
    }
    url = next;
  }
  throw new Error("Unreachable");
};
