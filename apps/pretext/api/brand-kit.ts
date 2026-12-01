import { liveStyles } from "../scripts/brand-kit.ts";

/** The copy saved with the deploy, used whenever the kit can't be read. */
const SAVED = "/brand/pretext-kit.css";

/**
 * The Pretex[t] brand kit as the app's stylesheet, read from the kit as it
 * is now. A change in the kit shows here within about a minute, with no
 * deploy: the edge keeps a copy for 60 seconds, then serves it while it
 * fetches the next one.
 */
export default {
  async fetch(request: Request) {
    try {
      const { css } = await liveStyles();
      return new Response(css, {
        headers: {
          // Public CSS; the kit editor on dallaspeters.com reads it to
          // check and sync (src/components/admin/KitSiteSync.tsx).
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "public, max-age=0, must-revalidate",
          "CDN-Cache-Control":
            "public, s-maxage=60, stale-while-revalidate=86400",
          "Content-Type": "text/css; charset=utf-8",
        },
      });
    } catch {
      return Response.redirect(new URL(SAVED, request.url), 307);
    }
  },
};
