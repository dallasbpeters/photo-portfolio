import { randomUUID } from "node:crypto";
import {
  addBundleToSandbox,
  createSandbox,
  renderMediaOnVercel,
  uploadToVercelBlob,
} from "@remotion/vercel";
import { waitUntil } from "@vercel/functions";
import { RenderRequest } from "../../../../types/schema";
import {
  bundleRemotionProject,
  formatSSE,
  type RenderProgress,
} from "./helpers";
import { restoreSnapshot } from "./restore-snapshot";
import {
  authFetch,
  remotionSessionToken,
} from "../../../lib/remotionSession";
import { RENDERS_FOLDER, trackLink } from "../../../lib/trackLinks";

export const maxDuration = 300;

export async function POST(req: Request) {
  const token = remotionSessionToken(req.headers.get("cookie"));
  if (!token) {
    return Response.json({ error: "Sign in to render videos" }, { status: 401 });
  }
  const session = await authFetch("/api/auth/me", {
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!session.ok) {
    return Response.json({ error: "Your sign-in has expired" }, { status: 401 });
  }

  const encoder = new TextEncoder();
  const stream = new TransformStream();
  const writer = stream.writable.getWriter();

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (!blobToken) {
    throw new Error(
      'BLOB_READ_WRITE_TOKEN is not set. To fix this, go to vercel.com, log in, select Storage, click "Create Database", select "Blob", link it to your project, then add BLOB_READ_WRITE_TOKEN to your .env file.'
    );
  }

  const payload = await req.json();
  const body = RenderRequest.parse(payload);

  const send = async (message: RenderProgress) => {
    await writer.write(encoder.encode(formatSSE(message)));
  };

  const runRender = async () => {
    await send({ phase: "Creating sandbox...", progress: 0, type: "phase" });
    const sandbox = process.env.VERCEL
      ? await restoreSnapshot()
      : await createSandbox({
          onProgress: async ({ progress, message }) => {
            await send({
              phase: message,
              progress,
              subtitle: "This is only needed during development.",
              type: "phase",
            });
          },
        });

    try {
      if (!process.env.VERCEL) {
        bundleRemotionProject(".remotion");
        await sandbox.mkDir("remotion-bundle");
        await addBundleToSandbox({ bundleDir: ".remotion", sandbox });
      }

      const { sandboxFilePath, contentType } = await renderMediaOnVercel({
        // HD players read a video as BT.709. The default writes the older
        // BT.601, which shifts every color (mint played as teal).
        colorSpace: "bt709",
        compositionId: body.id,
        inputProps: body.inputProps,
        onProgress: async (update) => {
          switch (update.stage) {
            case "opening-browser":
              await send({
                phase: "Opening browser...",
                progress: update.overallProgress,
                type: "phase",
              });
              break;
            case "selecting-composition":
              await send({
                phase: "Selecting composition...",
                progress: update.overallProgress,
                type: "phase",
              });
              break;
            case "render-progress":
              await send({
                phase: "Rendering video...",
                progress: update.overallProgress,
                type: "phase",
              });
              break;
            default:
              break;
          }
        },
        sandbox,
      });

      await send({
        phase: "Uploading video...",
        progress: 1,
        type: "phase",
      });

      // The store is private, so the page gets a signed link to the file.
      const blobPath = `${RENDERS_FOLDER}${randomUUID()}/${body.id}.mp4`;
      const { size } = await uploadToVercelBlob({
        access: "private",
        blobPath,
        blobToken,
        contentType,
        sandbox,
        sandboxFilePath,
      });

      await send({
        size,
        type: "done",
        url: trackLink(new URL(req.url).origin, blobPath, blobToken),
      });
    } catch (err) {
      console.log(err);
      await send({ message: (err as Error).message, type: "error" });
    } finally {
      await sandbox?.stop().catch(() => {});
      await writer.close();
    }
  };

  waitUntil(runRender());

  return new Response(stream.readable, {
    headers: {
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream",
    },
  });
}
