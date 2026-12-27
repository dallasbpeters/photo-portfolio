import { head } from "@vercel/blob";
import { NextResponse } from "next/server";
import { trackFromLink } from "../../../../../lib/trackLinks";

export const maxDuration = 300;

/** What a player needs to jump around in a track, passed on as it came. */
const PASSED_ON = [
  "accept-ranges",
  "content-length",
  "content-range",
  "content-type",
  "etag",
];

/** Plays one added track, for whoever holds its link. */
export async function GET(request: Request) {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  const pathname = token ? trackFromLink(request.url, token) : null;
  if (!(token && pathname)) {
    return NextResponse.json(
      { error: "This track link has expired" },
      { status: 403 }
    );
  }
  try {
    const { url } = await head(pathname, { token });
    const range = request.headers.get("range");
    const file = await fetch(url, {
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(range ? { Range: range } : {}),
      },
    });
    const headers = new Headers({
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    });
    for (const name of PASSED_ON) {
      const value = file.headers.get(name);
      if (value) {
        headers.set(name, value);
      }
    }
    return new Response(file.body, { headers, status: file.status });
  } catch {
    return NextResponse.json({ error: "Track not found" }, { status: 404 });
  }
}
