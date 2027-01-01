import { useState } from "react";

/**
 * What a color swatch opens (boards/ColorWell.tsx) is drawn over the whole
 * page, so a popup it is opened from sees every press and every move of focus
 * in it as the person leaving, and closes under the color being picked.
 *
 * The picker has a button behind it that covers the page, so while that is
 * there nothing else can have been meant.
 */
const behindPicker = (): HTMLButtonElement | null =>
  document.querySelector<HTMLButtonElement>(".color-well__scrim");

/** The ways a popup decides by itself that someone has left it. */
const LEAVING = new Set(["escape-key", "focus-out", "outside-press"]);

/** What a popup says of why it would open or close. */
export interface OpenChange {
  cancel: () => void;
  reason: string;
}

export type OnOpenChange = (open: boolean, change: OpenChange) => void;

/** Open or not, for a popup that may hold a color swatch. */
export const usePopOpen = () => {
  const [open, setOpen] = useState(false);
  const onOpenChange: OnOpenChange = (next, change) => {
    const behind = behindPicker();
    if (next || !(behind && LEAVING.has(change.reason))) {
      setOpen(next);
      return;
    }
    change.cancel();
    // One Escape closes one thing: the picker, as it is on top.
    if (change.reason === "escape-key") {
      behind.click();
    }
  };
  return { onOpenChange, open, setOpen };
};
