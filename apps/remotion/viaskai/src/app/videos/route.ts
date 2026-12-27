import { NextResponse } from "next/server";
import { AUDIENCE_FILES, newestRender } from "../../lib/audienceLinks";
import { allRenders } from "../../lib/renders";

export const dynamic = "force-dynamic";

/** The list is public, so a page on any site may read it in the browser. */
const ANY_SITE = { "Access-Control-Allow-Origin": "*" };

/** Lists the public video addresses, and which have a render behind them. */
export async function GET(request: Request) {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    return NextResponse.json(
      { error: "File storage isn’t connected" },
      { headers: ANY_SITE, status: 503 }
    );
  }
  try {
    const files = await allRenders(token);
    const { origin } = new URL(request.url);
    const videos = [...AUDIENCE_FILES.keys()].map((name) => ({
      rendered: newestRender(files, name)?.uploadedAt ?? null,
      url: `${origin}/videos/${name}`,
    }));
    return NextResponse.json(
      { missing: videos.filter(({ rendered }) => !rendered).length, videos },
      { headers: { ...ANY_SITE, "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Could not load the videos" },
      { headers: ANY_SITE, status: 502 }
    );
  }
}
