import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  falModelInput,
  falModelMasks,
  isFalModel,
} from "../../config/falModels.js";
import { getBearerUser } from "../_lib/auth.js";
import { handleCors } from "../_lib/cors.js";
import { eraseImage, generateImage, isFalConfigured } from "../_lib/fal.js";
import { parsePublicHttpUrl, sanitizeText } from "../_lib/httpUrl.js";
import { loadModelDefs } from "../_lib/modelStore.js";
import { parseJsonBody } from "../_lib/parseBody.js";
import { withRequestIdentity } from "../_lib/requestIdentity.js";

/** Long enough for a considered prompt, short enough to bound the request. */
const MAX_PROMPT = 1200;

/** An explicit http(s) scheme, which the source image URL must carry. */
const HTTP_SCHEME = /^https?:\/\//i;

/**
 * Reads a URL somebody else supplied, saying whether it was refused.
 *
 * An absent field is not a refusal — both URLs here are optional — so "no URL"
 * and "a URL we would not forward" have to be told apart by the caller.
 *
 * An explicit scheme is required. parsePublicHttpUrl helpfully prepends
 * https:// to a bare host, which is right for an admin pasting one into a form
 * but wrong for this: it turns "file:///etc/passwd" into a URL that looks
 * legitimate and forwards it to someone else's fetcher.
 */
function readRemoteUrl(value: unknown): { url: string | null; bad: boolean } {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) {
    return { bad: false, url: null };
  }
  const url = HTTP_SCHEME.test(raw) ? parsePublicHttpUrl(raw) : null;
  return { bad: !url, url };
}

/**
 * Why a mask cannot be honoured, or null if it can.
 *
 * `generateImage` ignores one it cannot route, which would repaint the whole
 * picture, bill for it, and hand back something indistinguishable from a mask
 * painted wrong. The same reasoning as `maskRefusal` in the board's run
 * endpoint, and the reason the Replace tool waited on this field.
 */
function maskRefusal(
  defs: Awaited<ReturnType<typeof loadModelDefs>>,
  model: string,
  maskUrl: string | null,
  sourceImageUrl: string | null
): string | null {
  if (!maskUrl) {
    return null;
  }
  if (!sourceImageUrl) {
    return "A mask needs a source image to paint into";
  }
  if (!falModelMasks(defs, model)) {
    return "That model cannot paint into part of an image. Choose Auto or a Flux style, or clear the mask.";
  }
  return null;
}

/** The photo editor's magic eraser: a picture and a mask, no prompt. */
const serveErase = async (
  body: Record<string, unknown>,
  res: VercelResponse
) => {
  const source = readRemoteUrl(body.sourceImageUrl);
  const mask = readRemoteUrl(body.maskUrl);
  if (!(source.url && mask.url)) {
    return res
      .status(400)
      .json({ error: "The eraser needs a picture and a painted area" });
  }
  try {
    return res.status(200).json(await eraseImage(source.url, mask.url));
  } catch (e) {
    console.error(e);
    return res
      .status(502)
      .json({ error: e instanceof Error ? e.message : "Could not erase that" });
  }
};

/**
 * Generates a board image, or a variation of an existing one.
 *
 * Admin-only, and deliberately so: every call spends money on the project's fal
 * account, so this must never be reachable by an anonymous visitor.
 */
const serve = async (req: VercelRequest, res: VercelResponse) => {
  if (handleCors(req, res)) {
    return;
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = getBearerUser(req.headers.authorization);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (!isFalConfigured()) {
    return res.status(503).json({
      error:
        "Image generation is not configured. Set FAL_API_KEY on the project.",
    });
  }

  const body = parseJsonBody(req.body);
  if (body.erase === true) {
    return await serveErase(body, res);
  }
  const prompt =
    typeof body.prompt === "string"
      ? sanitizeText(body.prompt).slice(0, MAX_PROMPT)
      : "";

  // Validated rather than passed through: this URL is handed to a third party
  // to go and fetch, so it must be an ordinary public http(s) address.
  const source = readRemoteUrl(body.sourceImageUrl);
  if (source.bad) {
    return res.status(400).json({
      error: "The source image must be a public http(s) URL",
    });
  }
  const sourceImageUrl = source.url;

  /*
   * The mask: a bitmap confining the repaint, white where the model may paint.
   *
   * Validated exactly like the source image, and for the same reason — it is
   * handed to fal to go and fetch, so a scheme-less string that parses into
   * something plausible must not get that far.
   */
  const mask = readRemoteUrl(body.maskUrl);
  if (mask.bad) {
    return res.status(400).json({
      error: "The mask must be a public http(s) URL",
    });
  }
  const maskUrl = mask.url;

  /*
   * The model, checked against the table rather than trusted.
   *
   * `generateImage` hands this straight to fal, so an arbitrary string here
   * would be a paid request to whatever it named. An unknown id is treated as
   * "auto" rather than refused: this endpoint is also reached by callers that
   * have no model to offer, and the choice is an improvement on the default
   * rather than a requirement of it.
   */
  const defs = await loadModelDefs();
  const requested = typeof body.model === "string" ? body.model.trim() : "";
  const model = requested && isFalModel(defs, requested) ? requested : null;

  /*
   * A prompt is required only by the models that read one.
   *
   * Removing a background and vectorising take a picture and nothing else —
   * their `input` is "image" — so demanding words for them meant inventing some
   * to get past this check, and whatever was invented was then sent to a model
   * that ignores it. The shape in the table is the authority, as it is
   * everywhere else fal's disagreements are recorded.
   */
  const shape = falModelInput(defs, model ?? "auto");
  if (!prompt && shape !== "image") {
    return res.status(400).json({ error: "A prompt is required" });
  }

  // A mask that could not be honoured is refused, never dropped.
  const refusal = maskRefusal(defs, model ?? "auto", maskUrl, sourceImageUrl);
  if (refusal) {
    return res.status(400).json({ error: refusal });
  }

  try {
    const image = await generateImage(prompt, sourceImageUrl, model, maskUrl);
    return res.status(200).json(image);
  } catch (e) {
    console.error(e);
    const message =
      e instanceof Error ? e.message : "Could not generate an image";
    // A timeout is the common failure and is worth saying plainly, since the
    // fix is simply to try again.
    return res.status(502).json({ error: message });
  }
};

/*
 * Wrapped so Claude can be reached without a key.
 *
 * Reaches describeImage through the same path a board run does.
 * The identity Vercel signs arrives as a request header, so the scope has to
 * be opened here — at the door — rather than passed down through every layer
 * that does not use it. See withRequestIdentity.
 */
export default function handler(req: VercelRequest, res: VercelResponse) {
  return withRequestIdentity(req.headers, () => serve(req, res));
}
