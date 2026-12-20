/**
 * A video post's shots: each one a clip a video model made from a picture
 * (a frame on the post's board, drawn with its text hidden), in order. The
 * post's words go back on top, sharp, when the video is made, so no model
 * ever draws a letter.
 *
 * Plain data on the post (GuidePost.shots), cleaned here for the kit's
 * document and the API alike.
 */

export interface PostShot {
  /** The clip, once made: an https address in the site's store. */
  clip?: string;
  /** Seconds of footage: every endpoint bills by it. */
  duration: ShotSeconds;
  /**
   * The frame on the post's board the clip starts from, and whose words go
   * over it. A brand image (`imageUrl`) starts it instead when chosen.
   */
  frameId: string;
  id: string;
  /** A brand kit image the clip starts from, in place of the frame. */
  imageUrl?: string;
  /** The video model (a row in Models), or "auto" for the first enabled. */
  model: string;
  /** What happens in the shot, for the model. */
  prompt: string;
}

export const SHOT_SECONDS = ["5", "10"] as const;
export type ShotSeconds = (typeof SHOT_SECONDS)[number];

export const MAX_SHOTS = 6;
export const MAX_SHOT_PROMPT = 800;

const ID = /^[\w-]{1,100}$/;
const MODEL = /^[\w./-]{1,200}$/;
const HTTPS = /^https:\/\/\S{1,2000}$/;

const shotOf = (value: unknown): PostShot | null => {
  if (!value || typeof value !== "object") {
    return null;
  }
  const { clip, duration, frameId, id, imageUrl, model, prompt } =
    value as Record<string, unknown>;
  if (
    typeof id !== "string" ||
    !ID.test(id) ||
    typeof frameId !== "string" ||
    !ID.test(frameId)
  ) {
    return null;
  }
  return {
    duration: SHOT_SECONDS.includes(duration as ShotSeconds)
      ? (duration as ShotSeconds)
      : "5",
    frameId,
    id,
    model: typeof model === "string" && MODEL.test(model) ? model : "auto",
    prompt:
      typeof prompt === "string" ? prompt.trim().slice(0, MAX_SHOT_PROMPT) : "",
    ...(typeof clip === "string" && HTTPS.test(clip.trim())
      ? { clip: clip.trim() }
      : {}),
    ...(typeof imageUrl === "string" && HTTPS.test(imageUrl.trim())
      ? { imageUrl: imageUrl.trim() }
      : {}),
  };
};

/** The shots as stored: valid ones, each id once, no more than MAX_SHOTS. */
export const cleanPostShots = (value: unknown): PostShot[] => {
  const seen = new Set<string>();
  const shots: PostShot[] = [];
  for (const raw of Array.isArray(value) ? value : []) {
    const shot = shotOf(raw);
    if (shot && !seen.has(shot.id) && shots.length < MAX_SHOTS) {
      seen.add(shot.id);
      shots.push(shot);
    }
  }
  return shots;
};

/** A new shot from a frame, ready to be described and made. */
export const newShot = (frameId: string): PostShot => ({
  duration: "5",
  frameId,
  id: crypto.randomUUID(),
  model: "auto",
  prompt: "",
});
