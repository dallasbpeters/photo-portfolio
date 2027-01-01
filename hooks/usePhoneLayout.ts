import { useSyncExternalStore } from "react";

/**
 * Whether the window is a phone's: narrow held upright, or low held sideways.
 *
 * For a screen whose parts differ on a phone, not only their sizes. A change
 * of size alone belongs in the stylesheet. `useSyncExternalStore` for the
 * reasons in lib/reducedMotion.ts; the server draws the wide layout.
 */

const QUERY = "(width < 40rem), (height < 30rem) and (pointer: coarse)";

const subscribe = (onChange: () => void): (() => void) => {
  const media = window.matchMedia?.(QUERY);
  if (!media) {
    return () => {
      /* nothing to unsubscribe from */
    };
  }
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

const read = (): boolean => window.matchMedia?.(QUERY).matches ?? false;

export const usePhoneLayout = (): boolean =>
  useSyncExternalStore(subscribe, read, () => false);
