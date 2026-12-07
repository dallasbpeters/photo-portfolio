import { apiBase } from "../services/portfolioService";

/**
 * A live site page's data and renderer, started the moment the app runs
 * (main.tsx), not once the app's shell has loaded its own settings and
 * routed to LiveSitePage: on a landing page that wait was most of the delay
 * before anything drew. LiveSitePage takes what was started here.
 */

const LIVE_PATH = /^\/s\/([^/]+)(?:\/([^/]+(?:\/[^/]+)?))?\/?$/;

let started: { key: string; res: Promise<Response> } | null = null;

const keyOf = (site: string, page: string) => `${site}/${page}`;

const siteQuery = (site: string, page: string) =>
  `${apiBase()}/api/site?${new URLSearchParams({ page, site })}`;

/** On a live page's address: its data and the renderer, both on their way. */
export const startLiveSite = (path: string) => {
  const match = LIVE_PATH.exec(path);
  if (!match) {
    return;
  }
  const site = decodeURIComponent(match[1] ?? "");
  const page = decodeURIComponent(match[2] ?? "");
  started = { key: keyOf(site, page), res: fetch(siteQuery(site, page)) };
  // Fetched now, run when needed.
  import("./renderSitePage").catch(() => undefined);
};

/** The page's data: the request started early when it is this page's. */
export const liveSiteResponse = (site: string, page: string) => {
  if (started?.key === keyOf(site, page)) {
    const { res } = started;
    started = null;
    return res;
  }
  return fetch(siteQuery(site, page));
};
