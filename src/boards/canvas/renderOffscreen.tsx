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

/** A picture as exactly `size` pixels, redrawn only when it came back otherwise. */
const atSize = async (blob: Blob, size: OffscreenSize): Promise<Blob> => {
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
    const out = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, blob.type || "image/png")
    );
    return out ?? blob;
  } finally {
    bitmap.close();
  }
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
  // Sized in CSS pixels, which a high-density screen draws at two or three
  // device pixels each: a 2288-wide picture came back 4576 wide on a laptop,
  // past what can be captured. Divided down so the canvas is the size asked.
  const density = window.devicePixelRatio || 1;
  host.style.cssText = `position:fixed;left:0;top:0;width:${size.width / density}px;height:${size.height / density}px;opacity:0.01;pointer-events:none;z-index:-2147483647;`;
  document.body.append(host);
  const root = createRoot(host);

  try {
    root.render(element);

    // Awaited, not returned: the `finally` below schedules the unmount, and it
    // has to be the capture that settles first.
    const captured = await captureWhenReady(
      host,
      Date.now() + READY_TIMEOUT_MS,
      null,
      accept
    );
    // A renderer that caps the density, or rounds, lands a pixel or two off.
    return await atSize(captured, size);
  } finally {
    // Unmounted on a later task: React refuses to unmount a root while it is
    // still rendering, and the capture above can land inside that window.
    setTimeout(() => {
      root.unmount();
      host.remove();
    }, 0);
  }
};
