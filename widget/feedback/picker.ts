import type { FeedbackView } from "../../config/webFeedback";
import { selectorFor, spotIn } from "./anchor";
import { h } from "./dom";

/**
 * Picking the spot a comment is about: a click on an element, or a box
 * dragged over part of the page. Escape stops.
 */

export interface Rect {
  height: number;
  left: number;
  top: number;
  width: number;
}

export interface Picked {
  /** The box they drew, in window pixels; null for a click. */
  clientBox: Rect | null;
  /** The pin's spot, in window pixels. */
  clientX: number;
  clientY: number;
  selector: string;
  view: FeedbackView;
  x: number;
  y: number;
}

/** A drag shorter than this is a click. */
const CLICK_PX = 5;

const rectOf = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
  height: Math.abs(b.y - a.y),
  left: Math.min(a.x, b.x),
  top: Math.min(a.y, b.y),
  width: Math.abs(b.x - a.x),
});

const place = (el: HTMLElement, r: Rect) => {
  el.style.left = `${r.left}px`;
  el.style.top = `${r.top}px`;
  el.style.width = `${r.width}px`;
  el.style.height = `${r.height}px`;
};

const contains = (outer: DOMRect, inner: Rect) =>
  outer.left <= inner.left + 1 &&
  outer.top <= inner.top + 1 &&
  outer.right >= inner.left + inner.width - 1 &&
  outer.bottom >= inner.top + inner.height - 1;

/** The innermost element around the whole box. */
const holderOf = (start: Element, box: Rect): Element => {
  let el: Element | null = start;
  while (el && el !== document.body) {
    if (contains(el.getBoundingClientRect(), box)) {
      return el;
    }
    el = el.parentElement;
  }
  return document.body;
};

const viewOf = (clientX: number, clientY: number): FeedbackView => ({
  docX: Math.min(
    1,
    (clientX + window.scrollX) / document.documentElement.scrollWidth
  ),
  docY: Math.round(clientY + window.scrollY),
  height: window.innerHeight,
  scrollY: Math.round(window.scrollY),
  width: window.innerWidth,
});

const pickedFrom = (
  el: Element,
  clientX: number,
  clientY: number,
  clientBox: Rect | null
): Picked => {
  const rect = el.getBoundingClientRect();
  const spot = spotIn(rect, clientX, clientY);
  const view = viewOf(clientX, clientY);
  if (clientBox && rect.width > 0 && rect.height > 0) {
    view.box = {
      h: Math.min(1, clientBox.height / rect.height),
      w: Math.min(1, clientBox.width / rect.width),
    };
  }
  return {
    clientBox,
    clientX,
    clientY,
    selector: selectorFor(el),
    view,
    x: spot.x,
    y: spot.y,
  };
};

export const pickSpot = (
  layer: HTMLElement,
  host: HTMLElement
): Promise<Picked | null> =>
  new Promise((resolve) => {
    const outline = h("div", { class: "fb-overlay__outline", hidden: true });
    const box = h("div", { class: "fb-overlay__box", hidden: true });
    const overlay = h(
      "div",
      { class: "fb-overlay", role: "presentation" },
      h("div", {
        class: "fb-overlay__hint",
        text: "Click a spot, or drag a box. Esc to stop.",
      }),
      outline,
      box
    );
    layer.append(overlay);
    let start: { x: number; y: number } | null = null;

    /** What is under the pointer on the page, past the overlay. */
    const under = (x: number, y: number): Element | null => {
      overlay.style.pointerEvents = "none";
      const el = document.elementFromPoint(x, y);
      overlay.style.pointerEvents = "";
      return el && el !== host && el !== document.documentElement ? el : null;
    };

    const finish = (picked: Picked | null) => {
      overlay.remove();
      window.removeEventListener("keydown", onKey, true);
      resolve(picked);
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        finish(null);
      }
    };

    overlay.addEventListener("pointermove", (event) => {
      if (start) {
        box.hidden = false;
        place(box, rectOf(start, { x: event.clientX, y: event.clientY }));
        return;
      }
      const el = under(event.clientX, event.clientY);
      outline.hidden = !el;
      if (el) {
        place(outline, el.getBoundingClientRect());
      }
    });
    overlay.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      overlay.setPointerCapture(event.pointerId);
      start = { x: event.clientX, y: event.clientY };
    });
    overlay.addEventListener("pointerup", (event) => {
      if (!start) {
        return;
      }
      const end = { x: event.clientX, y: event.clientY };
      const r = rectOf(start, end);
      const isClick = r.width < CLICK_PX && r.height < CLICK_PX;
      if (isClick) {
        const el = under(end.x, end.y);
        finish(el ? pickedFrom(el, end.x, end.y, null) : null);
        return;
      }
      const centre = under(r.left + r.width / 2, r.top + r.height / 2);
      const el = holderOf(centre ?? document.body, r);
      finish(pickedFrom(el, r.left, r.top, r));
    });
    window.addEventListener("keydown", onKey, true);
  });
