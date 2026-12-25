import { useEffect, useMemo, useRef, useState } from "react";
import { REDRAW_EVENT } from "./generators/glKeeper";
import { compositing } from "./imageComposite";
import type { ImageTool, RenderContext, StudioValues } from "./types";

/**
 * The live picture in a Studio tool.
 *
 * A tool that can `draw` is drawn straight onto a canvas at the size it shows
 * on screen (the browser draws a 2D canvas on the GPU), once per frame at
 * most however fast a slider moves. Building the whole SVG, escaping it into a
 * data URL and having the browser decode it on every change is what made a
 * mosaic of thousands of tiles stutter; the SVG is now made only when it's
 * needed, to go on the board or be downloaded.
 */
export function StudioPreview({
  ctx,
  tool,
  values,
}: {
  ctx: RenderContext;
  tool: ImageTool;
  values: StudioValues;
}) {
  if (!tool.draw || (ctx.image && compositing(values))) {
    return <SvgPreview ctx={ctx} tool={tool} values={values} />;
  }
  return <CanvasPreview ctx={ctx} tool={tool} values={values} />;
}

/**
 * Counts fonts arriving: type drawn before its face loads comes out empty
 * or in a stand-in, so a preview drawn from it redraws on each.
 */
const useFontArrivals = () => {
  const [fonts, setFonts] = useState(0);
  useEffect(() => {
    const done = () => setFonts((n) => n + 1);
    document.fonts.addEventListener("loadingdone", done);
    return () => document.fonts.removeEventListener("loadingdone", done);
  }, []);
  return fonts;
};

function SvgPreview({
  ctx,
  tool,
  values,
}: {
  ctx: RenderContext;
  tool: ImageTool;
  values: StudioValues;
}) {
  const fonts = useFontArrivals();
  const src = useMemo(
    () =>
      fonts >= 0
        ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(tool.render(values, ctx))}`
        : "",
    [tool, values, ctx, fonts]
  );
  return (
    <img
      alt={`${tool.name} preview`}
      height={ctx.height}
      src={src}
      width={ctx.width}
    />
  );
}

/** How many canvas pixels the preview needs: its box on screen, not the full size. */
const useResolution = (
  ref: React.RefObject<HTMLCanvasElement | null>,
  w: number,
  h: number
) => {
  const [k, setK] = useState(0);
  useEffect(() => {
    const box = ref.current?.parentElement;
    if (!box) {
      return;
    }
    const measure = () => {
      const dpr = window.devicePixelRatio || 1;
      const fit = Math.min(box.clientWidth / w, box.clientHeight / h) * dpr;
      // Never more than the picture itself, never so few it's mush.
      setK(Math.max(0.05, Math.min(1, fit || 1)));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  }, [ref, w, h]);
  return k;
};

function CanvasPreview({
  ctx,
  tool,
  values,
}: {
  ctx: RenderContext;
  tool: ImageTool;
  values: StudioValues;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  // Redrawn when a font finishes loading: type drawn before it arrives
  // comes out in a stand-in face.
  const [fonts, setFonts] = useState(0);
  // Also when a GPU context the browser took back is ready again (glKeeper).
  useEffect(() => {
    const done = () => setFonts((n) => n + 1);
    document.fonts.addEventListener("loadingdone", done);
    window.addEventListener(REDRAW_EVENT, done);
    return () => {
      document.fonts.removeEventListener("loadingdone", done);
      window.removeEventListener(REDRAW_EVENT, done);
    };
  }, []);
  const k = useResolution(ref, ctx.width, ctx.height);
  const pw = Math.max(1, Math.round(ctx.width * k));
  const ph = Math.max(1, Math.round(ctx.height * k));

  useEffect(() => {
    const canvas = ref.current;
    // Drawn once the canvas has taken its new size, which clears it.
    if (
      !(canvas && k && fonts >= 0) ||
      canvas.width !== pw ||
      canvas.height !== ph
    ) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      const g = canvas.getContext("2d");
      if (!g) {
        return;
      }
      tool.draw?.(g, values, ctx);
    });
    return () => cancelAnimationFrame(frame);
  }, [tool, values, ctx, k, pw, ph, fonts]);

  return (
    <canvas
      aria-label={`${tool.name} preview`}
      height={ph}
      ref={ref}
      role="img"
      width={pw}
    />
  );
}
