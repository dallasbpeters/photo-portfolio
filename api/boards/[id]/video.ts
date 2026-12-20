import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getBearerUser } from "../../_lib/auth.js";
import {
  sendBoardResultError,
  updateBoardResult,
} from "../../_lib/boardResult.js";
import { handleCors } from "../../_lib/cors.js";
import { getSql } from "../../_lib/db.js";
import {
  collectFromQueue,
  pollQueue,
  submitToQueue,
  videoUrlOf,
} from "../../_lib/falQueue.js";
import { loadModelRows } from "../../_lib/modelStore.js";
import { parseJsonBody } from "../../_lib/parseBody.js";
import { persistGenerated } from "../../_lib/persistGenerated.js";
import {
  readVideoMedia,
  type VideoRequest,
  videoBodyFor,
  videoRefusal,
} from "../../_lib/videoBody.js";

/**
 * Animating a still, in three requests instead of one.
 *
 * Its own endpoint rather than a branch inside run.ts, because a video does not
 * fit that shape at all: run.ts submits, waits and answers with a picture, and
 * a clip takes one to five minutes — past fal's request timeout and past the
 * serverless function's own ceiling, neither of which we can raise. So the work
 * is split at the two points where waiting would otherwise happen.
 *
 *   POST { action: "submit" }  → a receipt, in a second or two
 *   POST { action: "poll" }    → how far along, as often as the browser likes
 *   POST { action: "collect" } → the finished clip, copied into blob storage
 *
 * The waiting itself lives in the browser, which is where this app already
 * orchestrates runs: run.ts says a run cannot outlive the tab that started it,
 * and that is as true of a queued video. The receipt is handed back to the
 * client rather than stored, so nothing here has to be reconciled if the tab
 * goes away mid-clip — the job finishes at fal, unclaimed, and is simply not
 * collected. That costs the generation, which is the honest price of a design
 * with no durable jobs, and it is the same price a closed tab already pays for
 * an image.
 */

/** Mirrors run.ts, so a video cannot grow a node's history without bound. */
const MAX_HISTORY = 40;

interface StoredResult {
  history?: unknown[];
  url?: string;
}

const falKey = (): string | null => process.env.FAL_API_KEY?.trim() || null;

const failed = (res: VercelResponse, e: unknown, fallback: string) => {
  console.error(e);
  return res
    .status(502)
    .json({ error: e instanceof Error ? e.message : fallback });
};

/**
 * Submits the job and hands back where to watch it.
 *
 * The model is checked against the table first. A Generate node's model reaching
 * here would be submitted to a queue that does not serve it, and fal would
 * answer with a 404 naming an endpoint the user never chose.
 */
const submit = async (
  res: VercelResponse,
  key: string,
  body: VideoRequest & { model?: unknown }
) => {
  const media = readVideoMedia(body);
  const model = typeof body.model === "string" ? body.model : "";
  const rows = await loadModelRows();
  // "auto" is what every other model setting on the board defaults to, and the
  // Video node's was no exception — so a node nobody had touched submitted the
  // literal string "auto" and was told "that model is not one we know", which
  // reads as a broken feature rather than as an unmade choice. Resolved here,
  // where the table is already in hand, to the first enabled video row.
  const known =
    !model || model === "auto"
      ? rows.find((row) => row.output === "video" && row.enabled !== false)
      : rows.find((row) => row.id === model);
  if (!known) {
    return res.status(400).json({ error: "That model is not one we know." });
  }
  if (known.output !== "video") {
    return res.status(400).json({
      error: `${known.label} makes pictures, not video. Choose a video model.`,
    });
  }
  if (known.enabled === false) {
    return res
      .status(400)
      .json({ error: `${known.label} is switched off in Models.` });
  }

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const duration = typeof body.duration === "string" ? body.duration : "";
  // Before the submission, because after it the money is spent: what the
  // endpoint requires is read from its own schema, so a start frame is asked
  // for only by the models that take one and text-to-video asks for none.
  const refusal = videoRefusal(known, media, prompt);
  if (refusal) {
    return res.status(400).json({ error: refusal });
  }

  try {
    // `known.id`, not the requested string: "auto" resolved to a row above, and
    // submitting the word "auto" to the queue is a 404 naming an endpoint
    // nobody chose.
    const receipt = await submitToQueue(
      key,
      known.id,
      videoBodyFor(
        { id: known.id, imageParam: known.image_param },
        media,
        prompt,
        duration,
        { aspect: body.aspect, resolution: body.resolution }
      )
    );
    return res.status(200).json(receipt);
  } catch (e) {
    return failed(res, e, "Could not start the video");
  }
};

/**
 * The finished clip, copied into blob storage and written onto the node.
 *
 * Copied rather than linked for the same reason every generated image is: fal
 * serves from a scratch host, so a board pointing at that URL would quietly
 * lose its video. A clip is much larger than a picture, which makes the copy
 * slower but no less necessary.
 */
const collect = async (
  res: VercelResponse,
  key: string,
  boardId: string,
  body: { itemId?: unknown; responseUrl?: unknown }
) => {
  const itemId = typeof body.itemId === "string" ? body.itemId : "";
  const responseUrl =
    typeof body.responseUrl === "string" ? body.responseUrl : "";
  if (!(itemId && responseUrl)) {
    return res
      .status(400)
      .json({ error: "An item and a receipt are required" });
  }

  let url: string;
  try {
    const payload = await collectFromQueue(key, responseUrl);
    const found = videoUrlOf(payload);
    if (!found) {
      // The job reported itself finished and carried no video. Distinguished
      // from a failure because the money is already spent either way, and
      // "finished with nothing" is worth saying differently from "refused".
      return res
        .status(502)
        .json({ error: "The video finished but returned nothing." });
    }
    url = await persistGenerated(found, "boards/video");
  } catch (e) {
    return failed(res, e, "Could not collect the video");
  }

  const sql = getSql();
  const variation = {
    description: null,
    height: null,
    isVector: false,
    kind: "video",
    url,
    width: null,
  };
  try {
    const result = await updateBoardResult(
      sql,
      boardId,
      itemId,
      (previous) => {
        const stored = previous as StoredResult | null;
        return {
          history: [...(stored?.history ?? []), variation].slice(-MAX_HISTORY),
          kind: "video",
          ranAt: new Date().toISOString(),
          url,
          variations: [variation],
        };
      },
      true
    );
    return res.status(200).json({ result });
  } catch (e) {
    return sendBoardResultError(res, e, "Could not save the video");
  }
};

/**
 * A finished clip copied into the store and handed back, for a social
 * post's shot (config/postShots.ts): it belongs to the post, not to a node,
 * so nothing on the board is written.
 */
const collectClip = async (
  res: VercelResponse,
  key: string,
  body: { responseUrl?: unknown }
) => {
  const responseUrl =
    typeof body.responseUrl === "string" ? body.responseUrl : "";
  if (!responseUrl) {
    return res.status(400).json({ error: "A receipt is required" });
  }
  try {
    const found = videoUrlOf(await collectFromQueue(key, responseUrl));
    if (!found) {
      return res
        .status(502)
        .json({ error: "The video finished but returned nothing." });
    }
    return res
      .status(200)
      .json({ url: await persistGenerated(found, "boards/video") });
  } catch (e) {
    return failed(res, e, "Could not collect the video");
  }
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) {
    return;
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!getBearerUser(req.headers.authorization)) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const key = falKey();
  if (!key) {
    return res
      .status(503)
      .json({ error: "Video generation is not configured. Set FAL_API_KEY." });
  }

  const raw = req.query.id;
  const boardId = Array.isArray(raw) ? raw[0] : raw;
  if (!boardId) {
    return res.status(400).json({ error: "A board is required" });
  }

  const body = parseJsonBody(req.body) as Record<string, unknown>;
  switch (body.action) {
    case "submit":
      return submit(res, key, body);
    case "poll": {
      const statusUrl =
        typeof body.statusUrl === "string" ? body.statusUrl : "";
      if (!statusUrl) {
        return res.status(400).json({ error: "A receipt is required" });
      }
      try {
        return res.status(200).json(await pollQueue(key, statusUrl));
      } catch (e) {
        return failed(res, e, "Could not check the video");
      }
    }
    case "collect":
      return collect(res, key, boardId, body);
    case "collect-clip":
      return collectClip(res, key, body);
    default:
      return res.status(400).json({ error: "Unknown action" });
  }
}
