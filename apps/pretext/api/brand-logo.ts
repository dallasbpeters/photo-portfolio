import { liveStyles } from "../scripts/brand-kit.ts";
import { fetchSvg, logoFor } from "../scripts/kitLogos.ts";

/**
 * The Pretex[t] logo for one ground (?tone=on-light or on-dark), read from
 * the brand kit as it is now, the way api/brand-kit.ts reads the styles. A
 * logo changed in the kit shows here within about a minute, with no deploy.
 * The copy saved with the deploy stands in when the kit can't be read.
 */
export default {
  async fetch(request: Request) {
    const asked = new URL(request.url).searchParams.get("tone");
    const tone = asked === "on-dark" ? "on-dark" : "on-light";
    try {
      const { logos } = await liveStyles();
      const logo = logoFor(logos, tone);
      if (!logo) {
        throw new Error("The kit has no SVG logo");
      }
      return new Response(await fetchSvg(logo.url), {
        headers: {
          "Cache-Control": "public, max-age=0, must-revalidate",
          "CDN-Cache-Control":
            "public, s-maxage=60, stale-while-revalidate=86400",
          // The kit's file, served as a picture: nothing in it may run.
          "Content-Security-Policy":
            "default-src 'none'; style-src 'unsafe-inline'",
          "Content-Type": "image/svg+xml; charset=utf-8",
        },
      });
    } catch {
      return Response.redirect(
        new URL(`/brand/kit-logo-${tone}.svg`, request.url),
        307
      );
    }
  },
};
