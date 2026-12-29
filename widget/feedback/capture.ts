import { domToCanvas } from "modern-screenshot";

/**
 * A picture of what the client saw when they left a comment: the window's
 * view of the page, with the spot they picked marked on it. The widget
 * itself is left out. Returns a JPEG data URL, or null when the page could
 * not be drawn (the comment is sent without one).
 */

const MAX_WIDTH = 1600;
const TIMEOUT_MS = 8000;

export interface Mark {
  /** The box they drew, in window pixels; none for a click. */
  box: { height: number; left: number; top: number; width: number } | null;
  color: string;
  /** The spot, in window pixels. */
  x: number;
  y: number;
}

const withTimeout = <T>(work: Promise<T>): Promise<T | null> =>
  Promise.race([
    work,
    new Promise<null>((resolve) =>
      window.setTimeout(() => resolve(null), TIMEOUT_MS)
    ),
  ]);

const drawMark = (ctx: CanvasRenderingContext2D, mark: Mark, ratio: number) => {
  ctx.save();
  ctx.scale(ratio, ratio);
  ctx.strokeStyle = mark.color;
  ctx.lineWidth = 3;
  if (mark.box) {
    ctx.strokeRect(
      mark.box.left,
      mark.box.top,
      mark.box.width,
      mark.box.height
    );
  }
  ctx.beginPath();
  ctx.arc(mark.x, mark.y, 12, 0, Math.PI * 2);
  ctx.fillStyle = mark.color;
  ctx.globalAlpha = 0.9;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  ctx.restore();
};

export const captureView = async (
  leaveOut: Element,
  mark: Mark
): Promise<string | null> => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  try {
    const page = await withTimeout(
      domToCanvas(document.documentElement, {
        backgroundColor:
          getComputedStyle(document.body).backgroundColor || "#ffffff",
        filter: (node) => node !== leaveOut,
        height,
        scale: 1,
        style: {
          transform: `translate(${-window.scrollX}px, ${-window.scrollY}px)`,
        },
        width,
      })
    );
    if (!page) {
      return null;
    }
    const ratio = Math.min(1, MAX_WIDTH / width);
    const out = document.createElement("canvas");
    out.width = Math.round(width * ratio);
    out.height = Math.round(height * ratio);
    const ctx = out.getContext("2d");
    if (!ctx) {
      return null;
    }
    ctx.drawImage(page, 0, 0, out.width, out.height);
    drawMark(ctx, mark, ratio);
    return out.toDataURL("image/jpeg", 0.82);
  } catch {
    return null;
  }
};
