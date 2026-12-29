import { list } from "@vercel/blob";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { OWN_TRACKS_FOLDER, type OwnTrack } from "../../../../../types/tracks";
import { authFetch, remotionSessionToken } from "../../../../lib/remotionSession";
import { trackLink } from "../../../../lib/trackLinks";

const MAX_BYTES = 100 * 1024 * 1024;

const signedIn = async (request: Request): Promise<boolean> => {
  const token = remotionSessionToken(request.headers.get("cookie"));
  if (!token) {
    return false;
  }
  const session = await authFetch("/api/auth/me", {
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}` },
  });
  return session.ok;
};

const refused = () =>
  NextResponse.json({ error: "Sign in to use your tracks" }, { status: 401 });

/** The tracks added so far, newest first. */
export async function GET(request: Request) {
  if (!(await signedIn(request))) {
    return refused();
  }
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    return NextResponse.json(
      { error: "File storage isn’t connected" },
      { status: 503 }
    );
  }
  const { origin } = new URL(request.url);
  try {
    const { blobs } = await list({ prefix: OWN_TRACKS_FOLDER, token });
    const tracks: OwnTrack[] = blobs
      .sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime())
      .map(({ pathname }) => ({
        name: pathname.split("/").at(-1) ?? pathname,
        pathname,
        url: trackLink(origin, pathname, token),
      }));
    return NextResponse.json({ tracks });
  } catch {
    return NextResponse.json(
      { error: "Could not load your tracks" },
      { status: 502 }
    );
  }
}

/**
 * Lets the browser send a track straight to the app's file storage: a WAV is
 * larger than a request to this server may be.
 */
export async function POST(request: Request) {
  if (!(await signedIn(request))) {
    return refused();
  }
  try {
    const answer = await handleUpload({
      body: (await request.json()) as HandleUploadBody,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith(OWN_TRACKS_FOLDER)) {
          throw new Error("Tracks go in their own folder");
        }
        return {
          allowedContentTypes: ["audio/*"],
          maximumSizeInBytes: MAX_BYTES,
        };
      },
      request,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    return NextResponse.json(answer);
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 400 }
    );
  }
}
