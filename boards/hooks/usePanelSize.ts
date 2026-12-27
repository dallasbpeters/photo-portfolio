import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useState,
} from "react";

/**
 * A floating panel's size, set by dragging its corner and remembered in
 * this browser. Never more than the window: a size kept from a bigger
 * display shrinks to fit (useStudioSize.ts does the same for the Studio).
 */

interface Size {
  height: number;
  width: number;
}

const MARGIN = 16;

const read = (key: string, fallback: Size): Size => {
  try {
    const raw = JSON.parse(
      localStorage.getItem(key) ?? "null"
    ) as Partial<Size> | null;
    return typeof raw?.width === "number" && typeof raw.height === "number"
      ? { height: raw.height, width: raw.width }
      : fallback;
  } catch {
    return fallback;
  }
};

export const usePanelSize = (
  key: string,
  /** Fixes the panel's top-left corner where it is, so the dragged one follows. */
  pin: (panel: HTMLElement) => void,
  fallback: Size,
  least: Size
) => {
  const [size, setSize] = useState(() => read(key, fallback));

  const clamp = (next: Size): Size => ({
    height: Math.round(
      Math.min(Math.max(least.height, next.height), window.innerHeight - MARGIN)
    ),
    width: Math.round(
      Math.min(Math.max(least.width, next.width), window.innerWidth - MARGIN)
    ),
  });

  const startResize = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const panel = e.currentTarget.parentElement;
    if (panel) {
      pin(panel);
    }
    const from = { x: e.clientX, y: e.clientY };
    const start = size;
    let last = start;
    const move = (ev: PointerEvent) => {
      last = clamp({
        height: start.height + (ev.clientY - from.y),
        width: start.width + (ev.clientX - from.x),
      });
      setSize(last);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      try {
        localStorage.setItem(key, JSON.stringify(last));
      } catch {
        // Remembering is a convenience.
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const reset = () => {
    setSize(fallback);
    try {
      localStorage.removeItem(key);
    } catch {
      // As above.
    }
  };

  const style: CSSProperties = {
    height: `min(${size.height}px, calc(100dvh - ${MARGIN}px))`,
    width: `min(${size.width}px, calc(100vw - ${MARGIN}px))`,
  };

  return { reset, startResize, style };
};
