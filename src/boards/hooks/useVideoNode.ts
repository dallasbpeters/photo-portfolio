import { useCallback, useRef } from "react";
import { toast } from "sonner";
import { missingVideoInputs } from "../../../config/nodes/falVideoInputs.js";
import { portfolioService } from "../../services/portfolioService";
import type { BoardItem, BoardWire } from "../../types";
import { framesToRender, withFrameRenders } from "../io/frameRender";
import { videoInputsOf } from "../io/videoInputs";
import { runVideo } from "../io/videoRun";
import { runStore } from "../run/runStore";

/**
 * Running a Video node, which the graph runner cannot do.
 *
 * `useGraphRun` walks the board and expects each node to answer inside one
 * request. A clip answers over minutes, through a submit/poll/collect endpoint
 * of its own, so sending it down that path would either hold the whole
 * traversal or — worse, and what happened before this existed — fall through to
 * the image branch and hand a video model id to fal.run, which fails after the
 * request has been made.
 *
 * So the Run button forks on node type. That fork is the only thing that makes
 * the node work at all; everything under it was already built.
 *
 * Two doors, because there are two Run buttons. `useVideoRunner` is the work,
 * and the board's own Run needs it too: `runBoard` walks every node itself and
 * never saw this fork, so a board containing a Video node ran that node through
 * the image endpoint — the exact failure described above, reachable from the
 * larger of the two buttons. `useVideoNode` is the fork for a single node.
 */

/** Runs a node: a video here, anything else through the graph runner. */
export type RunNode = (itemId: string, force: boolean) => Promise<void>;

/** Runs one Video node. Throws when it fails, so a board run can stop after it. */
export type RunVideo = (itemId: string) => Promise<void>;

/** What a Video node reads off its own settings. */
const settingsOf = (item: BoardItem) => {
  const config = (item.config ?? {}) as Record<string, unknown>;
  const text = (key: string): string =>
    typeof config[key] === "string" ? (config[key] as string).trim() : "";
  // The camera direction is joined onto the prompt rather than sent separately:
  // every endpoint takes one prompt string, and the two are kept apart on the
  // node only so that a camera move is not written into the description of the
  // shot, where models draw it as an object in the scene.
  const motion = text("motion");
  const prompt = [text("prompt"), motion].filter(Boolean).join(". ");
  return {
    aspect: text("aspect") || "auto",
    duration: text("duration") || "5",
    model: text("model"),
    prompt,
    resolution: text("resolution") || "auto",
  };
};

/**
 * The work itself, with no opinion about which button asked for it.
 *
 * Refusals (nothing wired in, no board saved) toast and return; a generation
 * that actually failed throws, because a board run has to know not to spend
 * money on the nodes downstream of it.
 */
/** Uploads a designed frame's render, returning its address. */
const uploadFrame = async (png: Blob): Promise<string> =>
  (
    await portfolioService.uploadImageFile(
      new File([png], "frame.png", { type: "image/png" }),
      undefined,
      "boards/frames"
    )
  ).url;

export const useVideoRunner = (
  boardId: string | null,
  items: BoardItem[],
  wires: BoardWire[],
  onChange: (items: BoardItem[]) => void
): RunVideo => {
  // The board as it is *now*, not as it was when the run started.
  //
  // A video takes minutes, and every write below happens after that wait — so
  // a closure over `items` would rebuild the board from a snapshot taken before
  // it, silently undoing anything moved, added or dropped in the meantime. An
  // item dragged onto the canvas mid-run simply vanished a moment later.
  const latest = useRef(items);
  latest.current = items;

  return useCallback(
    async (itemId: string): Promise<void> => {
      const item = latest.current.find((c) => c.id === itemId);
      if (!item) {
        return;
      }
      if (!boardId) {
        toast.error("Save the board before generating a video");
        return;
      }
      // Everything comes off the wires rather than the node: start and end
      // frames, any number of references, a source clip and wired prompt
      // lines. Which of those the chosen endpoint needs is its own business —
      // a text-to-video model needs none of the pictures, a reference model
      // needs the list — so it is checked against the endpoint's schema here,
      // before anything is spent, and refused with what is actually missing.
      // A designed frame wired in goes as one picture, drawn now if needed.
      const stale = framesToRender(latest.current, wires, item.id);
      if (stale.length > 0) {
        const drawn = await withFrameRenders(
          stale,
          latest.current,
          uploadFrame,
          (message) => toast.error(message)
        );
        latest.current = drawn;
        onChange(drawn);
      }
      const wired = videoInputsOf(item, { items: latest.current, wires });
      const settings = settingsOf(item);
      const prompt = [settings.prompt, ...wired.prompts]
        .filter((part) => part.trim())
        .join(". ");
      const missing = missingVideoInputs(settings.model, {
        end: Boolean(wired.end),
        image: Boolean(wired.image),
        prompt: Boolean(prompt),
        references: wired.references.length,
        video: Boolean(wired.video),
      });
      if (missing.length > 0) {
        toast.error(`This model needs ${missing.join(" and ")}`);
        return;
      }
      const { aspect, duration, model, resolution } = settings;

      // Written onto the item, not into a hook-local flag: the node reads its
      // own `runState`, and that is the only thing on screen that can say a
      // four-minute wait has started. Without it the button appears to do
      // nothing at all — which is exactly how it looked.
      const patch = (fields: Partial<BoardItem>) =>
        onChange(
          latest.current.map((it) =>
            it.id === item.id
              ? { ...it, ...runStore.filterPatch(boardId, item.id, fields) }
              : it
          )
        );
      patch({ runError: null, runState: "running" });
      try {
        const result = await runVideo(
          boardId,
          item.id,
          {
            aspect,
            duration,
            inputs: {
              end: wired.end ?? undefined,
              image: wired.image ?? undefined,
              references: wired.references,
              video: wired.video ?? undefined,
            },
            model,
            prompt,
            resolution,
          },
          {
            // Queue position while it waits, so a long generation reads as
            // queued rather than stuck.
            onProgress: (next) =>
              patch({
                runError:
                  next.status === "IN_QUEUE" && next.queuePosition !== null
                    ? `Queued · ${next.queuePosition}`
                    : null,
              }),
          }
        );
        patch({
          result: result as unknown as BoardItem["result"],
          runState: "succeeded",
        });
        toast.success("Video ready");
      } catch (e) {
        // The message is fal's own wherever there is one — after a wait this
        // long, "it failed" is not an answer anybody can act on. Recorded on
        // the node as well as toasted, so it survives the toast fading.
        const message = e instanceof Error ? e.message : "The video failed";
        patch({ runError: message, runState: "failed" });
        toast.error(message);
        // Rethrown for the board run, which marks everything downstream skipped
        // rather than paying for nodes fed by a clip that never arrived. The
        // single-node caller below swallows it again — the node is already red.
        throw e instanceof Error ? e : new Error(message);
      }
    },
    [boardId, onChange, wires]
  );
};

/** The single-node Run button: a video here, anything else where it always went. */
export const useVideoNode = (
  items: BoardItem[],
  runOneVideo: RunVideo,
  fallback: RunNode
): RunNode => {
  const latest = useRef(items);
  latest.current = items;

  return useCallback(
    async (itemId: string, force: boolean): Promise<void> => {
      const item = latest.current.find((c) => c.id === itemId);
      // Everything that is not a video goes where it always went. The fork is
      // here rather than inside the graph runner so that runner keeps its one
      // rule — every node answers within a request — instead of gaining an
      // exception for the single node type that cannot.
      if (item?.nodeType !== "video") {
        return fallback(itemId, force);
      }
      try {
        await runOneVideo(itemId);
      } catch {
        // Already toasted and already written onto the node. Nothing downstream
        // is waiting on this one, so there is nothing further to say.
      }
    },
    [fallback, runOneVideo]
  );
};
