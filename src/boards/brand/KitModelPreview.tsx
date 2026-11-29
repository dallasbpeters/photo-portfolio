import { useEffect, useRef } from "react";
import type { KitModel } from "../../../config/kitShaders.js";
import { settingsFrom } from "../studio/svg3d/settings";
import { Svg3dStage } from "../studio/svg3d/svgScene";

/**
 * A kit's 3D piece, live and turning, as it was saved from the 3D SVG
 * Studio. Drawn only while on screen: a WebGL stage per piece adds up, and
 * a browser keeps only so many.
 */

const TURN = Math.PI * 2;

export default function KitModelPreview({ model }: { model: KitModel }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const settings = settingsFrom(model.settings);
    let stage: Svg3dStage | null = null;
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      if (!stage) {
        return;
      }
      if (settings.autoRotate && last) {
        stage.spinY += ((now - last) / 1000) * (settings.spin / 10) * TURN;
      }
      last = now;
      stage.apply(settings);
      stage.render();
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (stage) {
        return;
      }
      try {
        stage = new Svg3dStage(canvas);
        stage.setShape(
          model.svg,
          settings.depth,
          settings.bevel,
          settings.wireStyle,
          settings.wireframe
        );
        // The picture it was made over, when it has an address that lasts:
        // glass bends it, so without it the piece looks nothing like it did.
        if (settings.background === "picture" && settings.bgImage) {
          stage.setBackdrop(settings.bgImage);
        }
        stage.resize(canvas.clientWidth || 1, canvas.clientHeight || 1);
      } catch {
        stage?.dispose();
        stage = null;
        return;
      }
      last = 0;
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      stage?.dispose();
      stage = null;
    };
    const seen = new IntersectionObserver(([entry]) =>
      entry?.isIntersecting ? start() : stop()
    );
    seen.observe(canvas);
    const sized = new ResizeObserver(() =>
      stage?.resize(canvas.clientWidth || 1, canvas.clientHeight || 1)
    );
    sized.observe(canvas);
    return () => {
      seen.disconnect();
      sized.disconnect();
      stop();
    };
  }, [model]);
  return <canvas className="kit-model-preview" ref={canvasRef} />;
}
