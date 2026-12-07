import { liveKitCss } from "@/lib/brandKit";

/**
 * The Unruly Authors kit as the app's stylesheet, read from the kit as it
 * is now. A kit change shows within about a minute, with no deploy: the
 * edge keeps a copy for 60 seconds, then serves it while it fetches the
 * next. The kit editor on dallaspeters.com reads it too, to check the app
 * is in step (src/components/admin/KitSiteSync.tsx). When the kit can't be
 * read, the copy saved at the last build.
 */

const SAVED = "/brand/unruly-kit.css";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    return new Response(await liveKitCss(), {
      headers: {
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
}
