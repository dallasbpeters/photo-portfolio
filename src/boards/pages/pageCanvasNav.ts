import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { wheelIntent, wheelPixels } from "../geometry/viewportModel";
import { isTyping } from "../hooks/isTyping";

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 4;
/** How far one wheel or pinch pixel scales the page (Figma's feel). */
const WHEEL_RATE = 0.01;
/** The most one wheel event counts for: a mouse notch (~100px) zooms a
 * step, not 2.7×, while a pinch's small deltas pass through. */
const MAX_WHEEL_STEP = 30;

/** One wheel event's zoom, in pixels, capped. */
export const wheelStep = (deltaY: number, deltaMode: number): number => {
  const px = wheelPixels(deltaY, deltaMode);
  return Math.max(-MAX_WHEEL_STEP, Math.min(MAX_WHEEL_STEP, px));
};

/** The next zoom for a wheel or pinch of `deltaY`, kept in range. */
export const wheelZoom = (scale: number, deltaY: number): number =>
  Math.min(
    MAX_ZOOM,
    Math.max(MIN_ZOOM, scale * Math.exp(-deltaY * WHEEL_RATE))
  );

const sheetOf = (main: HTMLElement) =>
  main.querySelector<HTMLElement>(".page-builder__stage .page-design__sheet");

const CONTROLS =
  "button, a[href], summary, [role=button], [role=checkbox], [role=switch], [role=tab], [role=menuitem], [role=option], [role=combobox], [role=slider]";

/** A focused control Space presses. The layers on the stage are buttons
 * too, but there Space is the pan. */
const pressesSpace = (target: EventTarget | null) =>
  target instanceof Element &&
  Boolean(target.closest(CONTROLS)) &&
  !target.closest(".page-builder__stage");

/**
 * Framer's canvas navigation on the builder's scrolling middle:
 *
 * - Hold Space and drag to pan, from anywhere on the canvas; the drag never
 *   reaches the layer under it.
 * - Pinch on a trackpad (a wheel with ctrlKey) or ⌘/Ctrl-scroll to zoom
 *   about the pointer. Wheel events are folded into one zoom a frame, so a
 *   pinch re-renders the page at most once a frame.
 *
 * Plain scrolling stays the browser's own.
 */
export const useCanvasNav = ({
  pageWidth,
  setZoom,
}: {
  pageWidth: number;
  setZoom: (zoom: number) => void;
}) => {
  const ref = useRef<HTMLElement>(null);
  // The page point to keep under the pointer once a zoom has drawn.
  const anchor: RefObject<{
    px: number;
    py: number;
    x: number;
    y: number;
  } | null> = useRef(null);
  const setZoomRef = useRef(setZoom);
  setZoomRef.current = setZoom;

  useEffect(() => {
    const main = ref.current;
    if (!main) {
      return;
    }
    let space = false;
    let pan: { x: number; y: number; left: number; top: number } | null = null;
    let pending: { deltaY: number; x: number; y: number } | null = null;
    let frame = 0;

    const setSpace = (on: boolean) => {
      space = on;
      main.toggleAttribute("data-pan", on);
    };
    const keyDown = (event: KeyboardEvent) => {
      // A field always types it. With the pointer over the canvas Space is
      // the pan wherever focus is, as in Framer; elsewhere a focused
      // control keeps it, so the keyboard can still press it.
      if (
        event.code === "Space" &&
        !isTyping(event.target) &&
        (main.matches(":hover") || !pressesSpace(event.target))
      ) {
        // Space would also press a focused button or scroll the panel.
        event.preventDefault();
        setSpace(true);
      }
    };
    const keyUp = (event: KeyboardEvent) => {
      if (event.code === "Space" && space) {
        event.preventDefault();
        setSpace(false);
      }
    };
    const pointerDown = (event: PointerEvent) => {
      if (!space || event.button !== 0) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      main.setPointerCapture?.(event.pointerId);
      main.toggleAttribute("data-panning", true);
      pan = {
        left: main.scrollLeft,
        top: main.scrollTop,
        x: event.clientX,
        y: event.clientY,
      };
    };
    const pointerMove = (event: PointerEvent) => {
      if (!pan) {
        return;
      }
      event.stopPropagation();
      main.scrollLeft = pan.left - (event.clientX - pan.x);
      main.scrollTop = pan.top - (event.clientY - pan.y);
    };
    const pointerUp = () => {
      pan = null;
      main.removeAttribute("data-panning");
    };
    const zoomNow = () => {
      frame = 0;
      const sheet = sheetOf(main);
      const wheel = pending;
      pending = null;
      if (!(sheet && wheel)) {
        return;
      }
      const rect = sheet.getBoundingClientRect();
      const scale = rect.width / pageWidth;
      const next = wheelZoom(scale, wheel.deltaY);
      // At a limit nothing redraws, so an anchor would linger and pull the
      // scroll back on some later render.
      if (Math.abs(next - scale) < 1e-6) {
        return;
      }
      anchor.current = {
        px: (wheel.x - rect.left) / scale,
        py: (wheel.y - rect.top) / scale,
        x: wheel.x,
        y: wheel.y,
      };
      setZoomRef.current(next);
    };
    const onWheel = (event: WheelEvent) => {
      if (wheelIntent(event) !== "zoom") {
        return;
      }
      event.preventDefault();
      pending = {
        deltaY:
          (pending?.deltaY ?? 0) + wheelStep(event.deltaY, event.deltaMode),
        x: event.clientX,
        y: event.clientY,
      };
      frame ||= requestAnimationFrame(zoomNow);
    };
    const blur = () => setSpace(false);

    // Space is watched on the whole builder, so it works wherever focus is.
    const builder = main.closest<HTMLElement>(".page-builder") ?? main;
    builder.addEventListener("keydown", keyDown);
    builder.addEventListener("keyup", keyUp);
    window.addEventListener("blur", blur);
    // Capture: a pan starts before a layer or the marquee sees the press.
    main.addEventListener("pointerdown", pointerDown, { capture: true });
    main.addEventListener("pointermove", pointerMove, { capture: true });
    main.addEventListener("pointerup", pointerUp);
    main.addEventListener("pointercancel", pointerUp);
    main.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      cancelAnimationFrame(frame);
      builder.removeEventListener("keydown", keyDown);
      builder.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", blur);
      main.removeEventListener("pointerdown", pointerDown, { capture: true });
      main.removeEventListener("pointermove", pointerMove, { capture: true });
      main.removeEventListener("pointerup", pointerUp);
      main.removeEventListener("pointercancel", pointerUp);
      main.removeEventListener("wheel", onWheel);
    };
  }, [pageWidth]);

  // After a pinch has drawn, scroll so the page point under the pointer
  // before the zoom is under it again.
  useLayoutEffect(() => {
    const point = anchor.current;
    const main = ref.current;
    if (!(point && main)) {
      return;
    }
    const sheet = sheetOf(main);
    if (!sheet) {
      return;
    }
    anchor.current = null;
    const rect = sheet.getBoundingClientRect();
    const scale = rect.width / pageWidth;
    main.scrollLeft += rect.left + point.px * scale - point.x;
    main.scrollTop += rect.top + point.py * scale - point.y;
  });

  return ref;
};
