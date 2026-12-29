/**
 * A collection picture's edit, told to every open canvas.
 *
 * The server puts the new file wherever the old one was
 * (api/_lib/collectionImageLink.ts), but an open canvas saves its whole
 * arrangement and would write the old copy back. So the edit is announced
 * here, in this tab and in the app's other tabs, and an open canvas swaps
 * the address in its own layers (useCollectionImageFollow).
 */

const CHANNEL = "collection-images";
const EVENT = "collection-image-replaced";

export interface ImageSwap {
  from: string;
  to: string;
}

const channel = (): BroadcastChannel | null =>
  typeof BroadcastChannel === "undefined"
    ? null
    : new BroadcastChannel(CHANNEL);

export const announceImageSwap = (swap: ImageSwap): void => {
  window.dispatchEvent(new CustomEvent<ImageSwap>(EVENT, { detail: swap }));
  const out = channel();
  out?.postMessage(swap);
  out?.close();
};

const isSwap = (value: unknown): value is ImageSwap =>
  typeof (value as ImageSwap | null)?.from === "string" &&
  typeof (value as ImageSwap | null)?.to === "string";

/** Calls `on` for each edit announced; returns the unsubscribe. */
export const onImageSwap = (on: (swap: ImageSwap) => void): (() => void) => {
  const local = (e: Event) => {
    const { detail } = e as CustomEvent<unknown>;
    if (isSwap(detail)) {
      on(detail);
    }
  };
  const other = channel();
  if (other) {
    other.onmessage = (e: MessageEvent<unknown>) => {
      if (isSwap(e.data)) {
        on(e.data);
      }
    };
  }
  window.addEventListener(EVENT, local);
  return () => {
    window.removeEventListener(EVENT, local);
    other?.close();
  };
};
