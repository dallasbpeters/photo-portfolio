import sharp from "sharp";
import { liveKitLogos } from "@/lib/brandKit";
import type { LogoRole } from "@/lib/kitCss";

/**
 * The kit's logo as a PNG, for email: mail apps don't show SVG. Read from
 * the kit as it is now (?role=main|light|avatar|icon, main by default), so
 * a new logo in the kit reaches the next email. Drawn twice the size it is
 * shown, for sharp screens. Cached an hour at the edge.
 */

export const dynamic = "force-dynamic";

const ROLES = new Set<LogoRole>(["avatar", "icon", "light", "main"]);
const WIDTH = 480;

export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams.get("role") as LogoRole;
  const role = ROLES.has(asked) ? asked : "main";
  const url = (await liveKitLogos())[role];
  if (!url) {
    return new Response("The kit has no logo for that.", { status: 404 });
  }
  const svg = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!svg.ok) {
    return new Response("The kit's logo couldn't be read.", { status: 502 });
  }
  const png = await sharp(Buffer.from(await svg.arrayBuffer()), {
    density: 300,
  })
    .resize({ width: WIDTH })
    .png()
    .toBuffer();
  return new Response(new Uint8Array(png), {
    headers: {
      "Cache-Control": "public, max-age=3600",
      "CDN-Cache-Control":
        "public, s-maxage=3600, stale-while-revalidate=86400",
      "Content-Type": "image/png",
    },
  });
}
