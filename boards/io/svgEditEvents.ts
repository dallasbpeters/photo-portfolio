/**
 * Saving an edited SVG back onto its board item, from wherever it was edited
 * (the item's own tool bar), without threading the board's save through the
 * canvas to get there. The board editor answers (useBoardVectorTools); the
 * asker gets a promise that settles when the save has.
 */

const EVENT = "board-svg-save";
/** Asked only when no listener owned the item: the board's last resort. */
const UNCLAIMED = "board-svg-save-unclaimed";

interface Ask {
  done: (error?: Error) => void;
  itemId: string;
  svg: string;
}

const claimed = new WeakSet<Ask["done"]>();

export const saveSvgEdit = (itemId: string, svg: string): Promise<void> =>
  new Promise((resolve, reject) => {
    const done = (error?: Error) => (error ? reject(error) : resolve());
    const detail = { done, itemId, svg };
    window.dispatchEvent(new CustomEvent<Ask>(EVENT, { detail }));
    // No listener said it holds the item: the board takes it, and the
    // server says whether the item is the board's.
    if (!claimed.has(done)) {
      window.dispatchEvent(new CustomEvent<Ask>(UNCLAIMED, { detail }));
    }
    // Nobody listening at all (a published board): say so rather than hang.
    if (!claimed.has(done)) {
      reject(new Error("This board can't be changed here"));
    }
  });

const answer = (
  ask: Ask,
  handler: (itemId: string, svg: string) => Promise<void>
) => {
  claimed.add(ask.done);
  handler(ask.itemId, ask.svg).then(
    () => ask.done(),
    (err: unknown) =>
      ask.done(err instanceof Error ? err : new Error("Couldn't save it"))
  );
};

/**
 * The board's last resort: a save no listener owned. The board's list of
 * its items has missed one before (an item the toolbar showed but the list
 * did not yet hold), and the save was then refused outright.
 */
export const onUnclaimedSvgEdit = (
  handler: (itemId: string, svg: string) => Promise<void>
): (() => void) => {
  const listener = (e: Event) => {
    const ask = (e as CustomEvent<Ask>).detail;
    if (!claimed.has(ask.done)) {
      answer(ask, handler);
    }
  };
  window.addEventListener(UNCLAIMED, listener);
  return () => window.removeEventListener(UNCLAIMED, listener);
};

export const onSvgEdit = (
  handler: (itemId: string, svg: string) => Promise<void>,
  /**
   * Which items this listener is responsible for. With several listeners
   * on the page at once — the board and a component's own editor over it —
   * each answers only for the items it holds, so one save is never handled
   * twice. Left out, the listener answers for every item (the board's own).
   */
  owns?: (itemId: string) => boolean
): (() => void) => {
  const listener = (e: Event) => {
    const ask = (e as CustomEvent<Ask>).detail;
    if (owns && !owns(ask.itemId)) {
      return;
    }
    answer(ask, handler);
  };
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
};
