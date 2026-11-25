import { useEffect } from "react";

/**
 * Reads the board again whenever the visitor's edit panel opens, and when
 * the tab comes back into view while it is open.
 *
 * The published page loads the board once. The owner changing what visitors
 * may edit (a text layer switched off, a component's colour opened) then
 * never reached a page already open, so the panel kept offering fields the
 * board no longer exposed, and saving them did nothing.
 */
export const useFreshWhileEditing = (open: boolean, reload: () => unknown) => {
  useEffect(() => {
    if (!open) {
      return;
    }
    reload();
    const onShow = () => {
      if (document.visibilityState === "visible") {
        reload();
      }
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [open, reload]);
};
