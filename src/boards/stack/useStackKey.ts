import { useEffect } from "react";
import { isTyping } from "../hooks/isTyping";
import { keysTaken } from "../hooks/keysTaken";

/**
 * ⇧A puts the selection into an auto-layout stack, as it does in Figma.
 *
 * Not while typing, and not while the frame editor is open over the board:
 * that editor has its own ⇧A for its own layers.
 */
export const useStackKey = (wrap: () => void, enabled = true): void => {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    const down = (e: KeyboardEvent) => {
      if (
        !e.shiftKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.code !== "KeyA" ||
        isTyping(e.target) ||
        keysTaken() ||
        document.querySelector("[data-frame-editor]")
      ) {
        return;
      }
      e.preventDefault();
      wrap();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [enabled, wrap]);
};
