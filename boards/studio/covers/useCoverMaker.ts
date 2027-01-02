import { useState } from "react";
import { toast } from "sonner";
import {
  type CoverAnswer,
  type CoverAsk,
  coversApi,
} from "../../../services/coverService";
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
      finish,
      from,
      prepare,
    }: {
      /** The words to show for it, where a model gets more than was typed. */
      asked?: string;
      count?: number;
      /** Makes the cover of what was drawn, where that is only its picture. */
      finish?: (answer: CoverAnswer) => Promise<MadeCover>;
      /** The cover this one is a new version of. */
      from?: MadeCover;
      /** What has to be made ready first, to ask with. */
      prepare?: () => Promise<Partial<CoverAsk>>;
    } = {}
  ) => {
    setWaiting((n) => n + count);
    const jobs = Array.from({ length: count }, (_, i) => async () => {
      try {
        const cover = await coversApi.make({
          ...ask,
          ...(await prepare?.()),
          take: i + 1,
        });
        // Offered in every picture picker in the Studio from now on, and kept
        // there if the cover around it can't be put together.
        rememberMade(cover.url);
        addCover(
          finish
            ? await finish(cover)
            : {
                ...cover,
                asked: from?.asked ?? asked,
                scene: cover.scene || (from?.scene ?? ""),
                size: ask.size,
              }
        );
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
