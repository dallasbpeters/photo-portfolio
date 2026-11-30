import { type ComponentProps, lazy, Suspense } from "react";
import "./ShaderView.css";

/**
 * The shader stack, fetched only when one is actually on the page.
 *
 * The runtime behind it (`shaders/react`, 189 effects on WebGPU) is about
 * 830kB gzipped, more than the rest of a client-facing page put together.
 * Imported statically, every published board, deck and design review paid for
 * it before its first paint, though most of them hold no shader at all. Behind
 * this boundary it arrives with the first shader that renders, and the frame
 * holds its place meanwhile, so nothing around it moves.
 *
 * Offscreen exports (renderShaderStack) import ShaderViewLive directly: they
 * draw once and capture, and cannot wait out a Suspense boundary.
 */
const Live = lazy(async () => ({
  default: (await import("./ShaderViewLive")).ShaderView,
}));

export function ShaderView(props: ComponentProps<typeof Live>) {
  return (
    <Suspense fallback={<div aria-hidden className="shader-view" />}>
      <Live {...props} />
    </Suspense>
  );
}
