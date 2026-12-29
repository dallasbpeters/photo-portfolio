import { head } from "@vercel/blob";
import { NextResponse } from "next/server";
import { blobFile } from "../../../../../lib/blobFile";
import { RENDERS_FOLDER, trackFromLink } from "../../../../../lib/trackLinks";

export const maxDuration = 300;

/** Plays an added track or downloads a finished video, for whoever holds its link. */
export async function GET(request: Request) {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  const pathname = token ? trackFromLink(request.url, token) : null;
  if (!(token && pathname)) {
    return NextResponse.json(
      { error: "This link has expired" },
      { status: 403 }
    );
  }
  try {
    const { url } = await head(pathname, { token });
    const headers: Record<string, string> = {
      "Cache-Control": "private, max-age=3600",
    };
    if (pathname.startsWith(RENDERS_FOLDER)) {
      const name = pathname.split("/").at(-1);
      headers["Content-Disposition"] = `attachment; filename="${name}"`;
    }
    return await blobFile(request, url, token, headers);
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
