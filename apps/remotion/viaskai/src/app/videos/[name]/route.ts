import { NextResponse } from "next/server";
import { AUDIENCE_FILES, newestRender } from "../../../lib/audienceLinks";
import { blobFile } from "../../../lib/blobFile";
import { allRenders } from "../../../lib/renders";

export const maxDuration = 300;

const missing = (error: string, status: number) =>
  NextResponse.json(
    { error },
    { headers: { "Cache-Control": "no-store" }, status }
  );

/**
 * Plays the newest render of an audience video to anyone, for the public
 * website. The address never changes and needs no sign-in.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  const { name } = await params;
  if (!AUDIENCE_FILES.has(name)) {
    return missing("There is no video here", 404);
  }
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    return missing("File storage isn’t connected", 503);
  }
  try {
    const render = newestRender(await allRenders(token), name);
    if (!render) {
      return missing("This video hasn’t been rendered yet", 404);
    }
    return await blobFile(request, render.url, token, {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300",
    });
  } catch {
    return missing("Could not load this video", 502);
  }
}
