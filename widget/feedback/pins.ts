import type { PinKind } from "../../config/pinKinds";
import type { FeedbackConfig, FeedbackThread } from "../../config/webFeedback";
import { findBySelector, placeSpot } from "./anchor";
import { h, inkOn } from "./dom";

/**
 * The numbered pins on the page, one for each open thread, at the spot it
 * was left. The thread open in the panel also shows the box it was about.
 */

export interface PinSpot {
  id: string;
  kind: PinKind | null;
  n: number;
  selector: string | null;
  view: FeedbackThread["view"];
  x: number | null;
  y: number | null;
}

const colors = (config: FeedbackConfig, kind: PinKind | null) => {
  const color = kind ? config.theme.pinColors[kind] : config.theme.accent;
  return { "--pin": color, "--pin-ink": inkOn(color) };
};

/** The box of a thread about a dragged area, in the layer's pixels. */
const boxOf = (spot: PinSpot, origin: { left: number; top: number }) => {
  const box = spot.view?.box;
  const el = findBySelector(spot.selector);
  if (!(box && el && spot.x !== null && spot.y !== null)) {
    return null;
  }
  const r = el.getBoundingClientRect();
  return {
    height: box.h * r.height,
    left: r.left + window.scrollX + spot.x * r.width - origin.left,
    top: r.top + window.scrollY + spot.y * r.height - origin.top,
    width: box.w * r.width,
  };
};

export const drawPins = (
  layer: HTMLElement,
  host: HTMLElement,
  config: FeedbackConfig,
  spots: PinSpot[],
  current: string | null,
  onOpen: (id: string) => void
) => {
  const hostRect = host.getBoundingClientRect();
  const origin = {
    left: hostRect.left + window.scrollX,
    top: hostRect.top + window.scrollY,
  };
  const nodes: HTMLElement[] = [];
  for (const spot of spots) {
    const at = placeSpot(spot);
    if (!at) {
      continue;
    }
    const vars = colors(config, spot.kind);
    if (spot.id === current) {
      const box = boxOf(spot, origin);
      if (box) {
        nodes.push(
          h("div", {
            class: "fb-pin-box",
            style: `left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px`,
            ...vars,
          })
        );
      }
    }
    nodes.push(
      h("button", {
        "aria-label": `Comment ${spot.n}`,
        class: spot.id === current ? "fb-pin fb-pin--current" : "fb-pin",
        onClick: () => onOpen(spot.id),
        style: `left:${at.left - origin.left}px;top:${at.top - origin.top}px`,
        text: spot.n > 0 ? String(spot.n) : "+",
        type: "button",
        ...vars,
      })
    );
  }
  layer.replaceChildren(...nodes);
};
