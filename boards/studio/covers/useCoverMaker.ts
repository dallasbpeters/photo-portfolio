import { useState } from "react";
import { toast } from "sonner";
import { type CoverAsk, coversApi } from "../../../services/coverService";
import { rememberMade } from "../imageShelf";
import { addCover, type MadeCover } from "./madeCovers";

/** fal runs two at a time on a small account; more would only wait there. */
const AT_ONCE = 2;

/** Runs the jobs a few at a time, in order. */
const inTurns = async (jobs: (() => Promise<void>)[]) => {
  const queue = [...jobs];
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      // biome-ignore lint/performance/noAwaitInLoops: each worker takes the next job when its last is done
      await job();
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
};

/**
 * Making covers, one or several at once. Each lands as soon as it is drawn,
 * and one that fails says so without losing the others.
 */
export const useCoverMaker = () => {
  const [waiting, setWaiting] = useState(0);

  const make = async (
    ask: Omit<CoverAsk, "take">,
    {
      asked = ask.idea,
      count = 1,
      from,
    }: {
      /** The words to show for it, where a model gets more than was typed. */
      asked?: string;
      count?: number;
      /** The cover this one is a new version of. */
      from?: MadeCover;
    } = {}
  ) => {
    setWaiting((n) => n + count);
    const jobs = Array.from({ length: count }, (_, i) => async () => {
      try {
        const cover = await coversApi.make({ ...ask, take: i + 1 });
        addCover({
          ...cover,
          asked: from?.asked ?? asked,
          scene: cover.scene || (from?.scene ?? ""),
          size: ask.size,
        });
        // Offered in every picture picker in the Studio from now on.
        rememberMade(cover.url);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't make the cover");
      } finally {
        setWaiting((n) => n - 1);
      }
    });
    await inTurns(jobs);
  };

  return { make, waiting };
};
