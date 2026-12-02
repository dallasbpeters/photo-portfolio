import { type KeyboardEvent, useState } from "react";

const STOPS = [0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.5, 2, 3, 4];

/** The next stop past `scale` going in or out. */
export const zoomStep = (scale: number, direction: 1 | -1): number => {
  const next =
    direction > 0
      ? STOPS.find((stop) => stop > scale + 0.001)
      : [...STOPS].reverse().find((stop) => stop < scale - 0.001);
  return next ?? scale;
};

/** The scale the page is drawn at now, read off the drawn sheet. */
const drawnScale = (from: Element, width: number) => {
  const sheet = from
    .closest(".page-builder")
    ?.querySelector(".page-builder__stage .page-design__sheet");
  return sheet ? sheet.getBoundingClientRect().width / width : 1;
};

/**
 * The builder's zoom, as Framer's canvas has: ⌘+ and ⌘− step through fixed
 * stops, ⌘0 shows the page at 100% and ⇧1 fits it to the window again.
 * Null means fit.
 */
export const usePageZoom = (pageWidth: number) => {
  const [zoom, setZoom] = useState<number | null>(null);
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (
      event.target instanceof HTMLElement &&
      event.target.closest("input, textarea, select, [contenteditable=true]")
    ) {
      return;
    }
    const command = event.metaKey || event.ctrlKey;
    if (command && (event.key === "=" || event.key === "+")) {
      event.preventDefault();
      setZoom(zoomStep(drawnScale(event.currentTarget, pageWidth), 1));
    } else if (command && (event.key === "-" || event.key === "_")) {
      event.preventDefault();
      setZoom(zoomStep(drawnScale(event.currentTarget, pageWidth), -1));
    } else if (command && event.key === "0") {
      event.preventDefault();
      setZoom(1);
    } else if (!command && event.shiftKey && event.code === "Digit1") {
      event.preventDefault();
      setZoom(null);
    }
  };
  return { onKeyDown, setZoom, zoom };
};
