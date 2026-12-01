import { type RefObject, useEffect } from "react";
import type { AppearEffect } from "../../../config/conceptEffects.js";

/**
 * Shows a layer with an appear effect: at once for "load", or when it first
 * scrolls into view. Marks it done after the move so hover and press keep
 * their own timing. The published page does the same in siteDocument.ts.
 */
export function useAppear(
  ref: RefObject<HTMLElement | null>,
  appear: AppearEffect | undefined
) {
  const key = appear ? JSON.stringify(appear) : "";
  useEffect(() => {
    const node = ref.current;
    if (!(node && key)) {
      return;
    }
    const { delay, duration, trigger } = JSON.parse(key) as AppearEffect;
    node.removeAttribute("data-fx-shown");
    node.removeAttribute("data-fx-done");
    let timer = 0;
    const show = () => {
      // A frame at the start pose first, so the move has somewhere to go.
      requestAnimationFrame(() => {
        node.setAttribute("data-fx-shown", "");
        timer = window.setTimeout(
          () => node.setAttribute("data-fx-done", ""),
          delay + duration
        );
      });
    };
    if (trigger === "load" || typeof IntersectionObserver === "undefined") {
      show();
      return () => window.clearTimeout(timer);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          show();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [ref, key]);
}
