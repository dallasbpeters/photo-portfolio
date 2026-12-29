import { type HandleUploadBody, handleUpload } from "@vercel/blob/client";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { CLIENT_UPLOAD_PREFIX } from "../config/clientPortal.js";
import { FONT_UPLOAD_TYPES } from "../config/fontUpload.js";
import {
  AUDIO_UPLOAD_TYPES,
  SOUND_UPLOAD_PREFIX,
  UPLOAD_TYPES,
} from "../config/uploads.js";
import { getSessionUser } from "./_lib/auth.js";
import { handleCors } from "./_lib/cors.js";

/**
 * Print jobs (a sheet too big to post, see printTransport.ts) are plain text;
 * brand fonts are font files and the stylesheet that declares them
 * (config/fontUpload.ts); kit sound tracks are audio (config/uploads.ts);
 * film bundles are packed Remotion projects (config/kitFilms.ts); everything
 * else is a picture or a clip.
 */
/** Where a client may upload. */
const MEMBER_FOLDERS = [
  `${CLIENT_UPLOAD_PREFIX}/`,
  "print-jobs/",
  "print-files/",
];

export const typesFor = (pathname: string): string[] => {
  if (pathname.startsWith("print-jobs/")) {
    return ["text/plain"];
  }
  // A deliverable's print-ready PDF, for the client's printer (printOrders.ts).
  if (pathname.startsWith("print-files/")) {
    return ["application/pdf"];
  }
  if (pathname.startsWith("brand-fonts/")) {
    return [...FONT_UPLOAD_TYPES];
  }
  if (pathname.startsWith(`${SOUND_UPLOAD_PREFIX}/`)) {
    return [...AUDIO_UPLOAD_TYPES];
  }
  // A brand film's Remotion project, packed, for api/brand-kits/film-render.ts.
  if (pathname.startsWith("film-bundles/")) {
    return ["application/gzip", "application/x-gzip"];
  }
  return [...UPLOAD_TYPES];
};

/**
 * Signs client-side uploads to Vercel Blob.
 *
 * The browser sends bytes straight to Blob storage; this function only
 * authorises the transfer. The previous design base64-encoded the file into a
 * JSON request body, which capped uploads at roughly 3.3MB: Vercel rejects
 * function payloads above ~4.5MB, and base64 inflates a file by a third. Every
 * photo above that failed with an opaque 413 before any of this code ran, so
 * the friendly size message could never fire — and a normal camera JPEG could
 * not be uploaded at all.
 *
 * Going direct also means no size ceiling worth worrying about, real progress
 * events, and no multi-megabyte string sitting in function memory.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) {
    return;
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
    return res.status(503).json({
      error: "Upload storage is not configured",
      hint: "Set BLOB_READ_WRITE_TOKEN on the project (all environments). See .env.example.",
    });
  }

  try {
    const body = req.body as HandleUploadBody;

    const jsonResponse = await handleUpload({
      body,

      onBeforeGenerateToken: (pathname, clientPayload) => {
        // The upload helper posts here directly, so the session token travels in
        // clientPayload rather than an Authorization header.
        // The admin uploads anywhere; a client (a member) only into the
        // client uploads folder, from the portal (_lib/clientPortal.ts), and
        // their own print jobs and print files (a design printed from the
        // client area: the file is only kept once printOrders.ts checks it).
        const session = getSessionUser(`Bearer ${clientPayload ?? ""}`);
        const allowed =
          session?.role === "admin" ||
          (session && MEMBER_FOLDERS.some((f) => pathname.startsWith(f)));
        const user = allowed ? session : null;
        if (!user) {
          throw new Error("Unauthorized");
        }

        return Promise.resolve({
          // Namespaced per user, and suffixed so re-uploading the same filename
          // never overwrites an existing photo.
          addRandomSuffix: true,
          allowedContentTypes: typesFor(pathname),
          tokenPayload: JSON.stringify({ pathname, userId: user.userId }),
        });
      },

      onUploadCompleted: async () => {
        // Vercel calls this from its own servers once the transfer lands. The
        // client already receives the URL, and the photo row is created by the
        // caller, so there is nothing to do here — but the callback must exist.
      },
      request: req,
    });

    return res.status(200).json(jsonResponse);
  } catch (e) {
    console.error(e);
    const message = e instanceof Error ? e.message : "Upload failed";
    if (message === "Unauthorized") {
      return res.status(401).json({ error: "Unauthorized" });
    }
    return res.status(400).json({ error: message });
  }
}
