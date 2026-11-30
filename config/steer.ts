/**
 * Steering an image node away from what it made and you did not want.
 *
 * Stored on the node as `config.steer`: the pictures marked "not this" (each
 * with an optional note on why), the ones marked "more like this", and a
 * switch. Before a run, Claude looks at them beside the prompt and rewrites
 * the prompt to move away from the rejected look (api/_lib/steerPrompt.ts).
 * An image model cannot learn from a picture it is shown as a "no"; words it
 * is given, it can follow.
 *
 * Shared by the canvas, the board save and the canvas agent, so all three
 * agree on what a stored steer means and how large it may grow.
 */

export interface SteerMark {
  /** Why not, or what is good about it, in the owner's words. */
  note?: string;
  url: string;
}

export interface Steer {
  liked: SteerMark[];
  /** True when the owner switched steering off for this node. */
  off?: boolean;
  rejected: SteerMark[];
}

/** The latest few count: older marks were about an earlier prompt. */
export const MAX_REJECTED = 6;
export const MAX_LIKED = 4;
export const MAX_NOTE = 200;

const HTTPS = /^https:\/\/\S{1,2000}$/;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const marksOf = (raw: unknown, max: number): SteerMark[] => {
  const seen = new Set<string>();
  const out: SteerMark[] = [];
  for (const entry of Array.isArray(raw) ? raw : []) {
    if (!(isRecord(entry) && typeof entry.url === "string")) {
      continue;
    }
    if (!HTTPS.test(entry.url) || seen.has(entry.url)) {
      continue;
    }
    seen.add(entry.url);
    const note =
      typeof entry.note === "string"
        ? entry.note.trim().slice(0, MAX_NOTE)
        : "";
    out.push(note ? { note, url: entry.url } : { url: entry.url });
  }
  // Newest last; keep the newest.
  return out.slice(-max);
};

/** A stored steer, checked and bounded, or null when there is none. */
export const cleanSteer = (raw: unknown): Steer | null => {
  if (!isRecord(raw)) {
    return null;
  }
  const rejected = marksOf(raw.rejected, MAX_REJECTED);
  const liked = marksOf(raw.liked, MAX_LIKED);
  if (rejected.length === 0 && liked.length === 0 && raw.off !== true) {
    return null;
  }
  return { liked, rejected, ...(raw.off === true ? { off: true } : {}) };
};

export const steerOf = (
  config: Record<string, unknown> | null | undefined
): Steer => cleanSteer(config?.steer) ?? { liked: [], rejected: [] };

/** Whether a run should steer: on, with something to steer away from. */
export const steering = (steer: Steer): boolean =>
  !steer.off && steer.rejected.length > 0;

export type SteerMarkKind = "liked" | "rejected";

/** How a picture is marked now, if it is. */
export const markOf = (steer: Steer, url: string): SteerMarkKind | null => {
  if (steer.rejected.some((m) => m.url === url)) {
    return "rejected";
  }
  return steer.liked.some((m) => m.url === url) ? "liked" : null;
};

/**
 * The steer with `url` marked `kind` (and the note, when given), taken out of
 * the other list; `null` clears its mark. Pure, for the canvas and the agent.
 */
export const withMark = (
  steer: Steer,
  url: string,
  kind: SteerMarkKind | null,
  note?: string
): Steer => {
  const was = [...steer.rejected, ...steer.liked].find((m) => m.url === url);
  const keptNote = note === undefined ? was?.note : note.trim();
  const mark: SteerMark = keptNote
    ? { note: keptNote.slice(0, MAX_NOTE), url }
    : { url };
  const rejected = steer.rejected.filter((m) => m.url !== url);
  const liked = steer.liked.filter((m) => m.url !== url);
  if (kind === "rejected") {
    rejected.push(mark);
  } else if (kind === "liked") {
    liked.push(mark);
  }
  return {
    liked: liked.slice(-MAX_LIKED),
    rejected: rejected.slice(-MAX_REJECTED),
    ...(steer.off ? { off: true } : {}),
  };
};

/** The node's config with this steer, or without one when it is empty. */
export const configWithSteer = (
  config: Record<string, unknown> | null | undefined,
  steer: Steer
): Record<string, unknown> => {
  const { steer: _old, ...rest } = config ?? {};
  const clean = cleanSteer(steer);
  return clean ? { ...rest, steer: clean } : rest;
};
