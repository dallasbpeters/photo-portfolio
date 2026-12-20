import type { ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { CaptureError, captureShader } from "./captureCanvas";

/**
 * Rendering something to a file, away from the board.
 *
 * Anything drawn live — a shader stack, a halftone — has never existed as a
 * file, and a run or an export is the first moment it has to. The same division
 * composite already uses: only the browser can produce it, so it produces it
 * deliberately.
 *
 * Mounted offscreen rather than captured from the node on the canvas, for three
 * reasons. A node is sized to however it was dragged, and an export should not
 * change resolution because someone resized a box. A node scrolled out of view
 * may not be rendering at all. And one caught mid-resize is captured mid-resize.
 */

/** A draw is usually one image load away; past this something is wrong. */
const READY_TIMEOUT_MS = 8000;
const POLL_MS = 60;

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export interface OffscreenSize {
  height: number;
  width: number;
}

/**
 * The next attempt at a capture, or the last failure once the deadline passes.
 *
 * Each attempt tail-calls the next rather than looping, so a run is a chain of
 * waits: one poll is one call, and the only way out is a capture or the clock.
 */
const captureWhenReady = async (
  host: HTMLElement,
  deadline: number,
  lastError: unknown,
  accept?: (blob: Blob) => Promise<boolean>,
  lastBlob: Blob | null = null
): Promise<Blob> => {
  if (Date.now() >= deadline) {
    // A frame the caller would rather not have still beats none at all.
    if (lastBlob) {
      return lastBlob;
    }
    throw lastError instanceof CaptureError
      ? lastError
      : new CaptureError("It did not finish drawing in time.");
  }

  await wait(POLL_MS);
  let blob: Blob;
  try {
    blob = await captureShader(host);
  } catch (err) {
    return await captureWhenReady(host, deadline, err, accept, lastBlob);
  }
  if (accept && !(await accept(blob))) {
    return await captureWhenReady(host, deadline, lastError, accept, blob);
  }
  return blob;
};

/** How many more captures a picture is given to stop changing. */
const SETTLE_TRIES = 6;
/** Between those captures: long enough for an effect still being built. */
const SETTLE_MS = 150;
/** How many captures in a row must match the one before. */
const SETTLE_MATCHES = 2;

const sameBytes = async (a: Blob, b: Blob): Promise<boolean> => {
  if (a.size !== b.size) {
    return false;
  }
  const [x, y] = await Promise.all([a.arrayBuffer(), b.arrayBuffer()]);
  const left = new Uint8Array(x);
  const right = new Uint8Array(y);
  return left.every((byte, i) => byte === right[i]);
};

/**
 * The capture once it has stopped changing.
 *
 * The first frames are not always the finished picture. An effect is built
 * after its picture is on the canvas, so for a moment the picture is there
 * without it: about one mosaic in six was saved as the plain photo, soft.
 * A still effect stops changing within a few frames; one that moves never
 * does, so it is given a few tries and then taken as it is.
 */
const settled = async (
  host: HTMLElement,
  first: Blob,
  deadline: number,
  tries = SETTLE_TRIES,
  matches = 0
): Promise<Blob> => {
  if (tries === 0 || matches === SETTLE_MATCHES || Date.now() >= deadline) {
    return first;
  }
  await wait(SETTLE_MS);
  let next: Blob;
  try {
    next = await captureShader(host);
  } catch {
    return first;
  }
  const same = await sameBytes(first, next);
  return await settled(host, next, deadline, tries - 1, same ? matches + 1 : 0);
};

/** How far off, in pixels, a capture can be and still be the size asked. */
const ROUNDING_SLACK = 2;

/** A picture as exactly `size` pixels, redrawn only when it came back otherwise. */
export const atSize = async (
  blob: Blob,
  size: OffscreenSize
): Promise<Blob> => {
  const bitmap = await createImageBitmap(blob);
  try {
    if (bitmap.width === size.width && bitmap.height === size.height) {
      return blob;
    }
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const g = canvas.getContext("2d");
    if (!g) {
      return blob;
    }
    g.imageSmoothingQuality = "high";
    g.drawImage(bitmap, 0, 0, size.width, size.height);
    // A pixel or two off is rounding, not a different size: stretching
    // 1023 pixels over 1024 softened every edge in the picture. Its own
    // pixels go over the stretched copy, which then only fills the last
    // row or column.
    const near =
      Math.abs(bitmap.width - size.width) <= ROUNDING_SLACK &&
      Math.abs(bitmap.height - size.height) <= ROUNDING_SLACK;
    if (near) {
      g.drawImage(bitmap, 0, 0);
    }
    const out = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, blob.type || "image/png")
    );
    return out ?? blob;
  } finally {
    bitmap.close();
  }
};

/** The most device pixels the shader library draws for one CSS pixel. */
const LIBRARY_DENSITY = 2;
/** Larger than any picture drawn here, in CSS pixels. */
const WIDE_VIEWPORT = 32_768;
const VIEWPORT_KEYS = ["innerWidth", "innerHeight"] as const;
let widened = 0;
const kept = new Map<string, PropertyDescriptor | undefined>();

/**
 * The window reported as very large while a big picture is drawn; the
 * returned function puts it back.
 *
 * The shader library never draws more pixels than the window has: a
 * 3000-wide picture in a 1400-wide window was drawn 1400 wide and then
 * stretched back to 3000, soft. It reads the window's size and offers no
 * other way to ask for more, so the size it reads is what changes, and only
 * for a picture that does not fit.
 */
const widenViewport = (): (() => void) => {
  if (widened === 0) {
    for (const key of VIEWPORT_KEYS) {
      kept.set(key, Object.getOwnPropertyDescriptor(window, key));
      Object.defineProperty(window, key, {
        configurable: true,
        get: () => WIDE_VIEWPORT,
      });
    }
  }
  widened += 1;
  return () => {
    widened -= 1;
    if (widened > 0) {
      return;
    }
    for (const key of VIEWPORT_KEYS) {
      const was = kept.get(key);
      if (was) {
        Object.defineProperty(window, key, was);
      } else {
        Reflect.deleteProperty(window, key);
      }
    }
  };
};

/** The page's own size, which stays true while the window's is widened. */
const fitsViewport = (width: number, height: number): boolean =>
  width <= document.documentElement.clientWidth &&
  height <= document.documentElement.clientHeight;

/** True when a capture is as large as was asked, give or take rounding. */
const SIZE_SLACK = 0.99;
const widthOf = async (blob: Blob): Promise<number> => {
  const bitmap = await createImageBitmap(blob);
  const { width } = bitmap;
  bitmap.close();
  return width;
};

/**
 * A PNG of `element`, rendered at `size`.
 *
 * Polls for a *non-blank* capture rather than waiting a fixed time. These
 * renderers draw on an image's load event, so the first frames after mounting
 * are legitimately empty — the difference between exporting the picture and
 * exporting the moment before it.
 */
export const renderOffscreen = async (
  element: ReactElement,
  size: OffscreenSize,
  /**
   * Whether a drawn frame is the finished picture. Some effects draw a
   * frame or two before their picture is in (CRT: solid black); with this,
   * the capture waits past them, and takes the last frame at the deadline.
   */
  accept?: (blob: Blob) => Promise<boolean>
): Promise<Blob> => {
  const host = document.createElement("div");
  // Off screen rather than hidden: `display: none` gives the canvas no size and
  // nothing to draw into, and `visibility: hidden` still reserves layout on
  // whatever page it is borrowing.
  /*
   * On screen, but behind the page.
   *
   * Not at -99999px, which is the obvious way to hide it and the one that does
   * not work: the shader library watches with an IntersectionObserver and stops
   * rendering anything that is not in the viewport, so a host parked off the
   * left edge polls until it times out and captures a blank. Behind everything
   * at zero opacity is still "in view" as far as the observer is concerned.
   */
  // Sized in CSS pixels, which a high-density screen draws at two device
  // pixels each: a 2288-wide picture came back 4576 wide on a laptop, past
  // what can be captured. Divided down so the canvas is the size asked. The
  // library stops at two, so a screen of three (or a zoomed page) is
  // divided by two, not three: by three, the picture was drawn at
  // two-thirds of its size and stretched.
  const density = Math.min(window.devicePixelRatio || 1, LIBRARY_DENSITY);
  const place = (k: number) => {
    host.style.cssText = `position:fixed;left:0;top:0;width:${size.width / k}px;height:${size.height / k}px;opacity:0.01;pointer-events:none;z-index:-2147483647;`;
  };
  place(density);
  const narrow = fitsViewport(size.width / density, size.height / density)
    ? null
    : widenViewport();
  document.body.append(host);
  const root = createRoot(host);

  try {
    root.render(element);

    // Awaited, not returned: the `finally` below schedules the unmount, and it
    // has to be the capture that settles first.
    const take = async (ok?: (blob: Blob) => Promise<boolean>) => {
      const deadline = Date.now() + READY_TIMEOUT_MS;
      return await settled(
        host,
        await captureWhenReady(host, deadline, null, ok),
        deadline
      );
    };
    let captured = await take(accept);
    // Drawn smaller than asked (a phone's lower density): sized again from
    // the density it really drew at, and taken once it has grown.
    const drawn = await widthOf(captured);
    if (drawn < size.width * SIZE_SLACK) {
      const real = drawn / host.getBoundingClientRect().width;
      place(real);
      const whole = async (blob: Blob) =>
        (await widthOf(blob)) >= size.width * SIZE_SLACK &&
        (accept ? await accept(blob) : true);
      captured = await take(whole);
    }
    // A renderer that rounds lands a pixel or two off.
    return await atSize(captured, size);
  } finally {
    narrow?.();
    // Unmounted on a later task: React refuses to unmount a root while it is
    // still rendering, and the capture above can land inside that window.
    setTimeout(() => {
      root.unmount();
      host.remove();
    }, 0);
  }
};
