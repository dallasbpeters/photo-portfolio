import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { createNeutralEdit } from "../../editor/adjustments";
import { usePhotoPipeline } from "../../editor/usePhotoPipeline";

/** A one-colour picture, as a data URL. */
const picture = (color: string): string => {
  const canvas = document.createElement("canvas");
  canvas.width = 40;
  canvas.height = 20;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("no 2d context — this test needs a real browser");
  }
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 40, 20);
  return canvas.toDataURL("image/png");
};

const EDIT = createNeutralEdit();
const state: { error: string | null; ready: boolean } = {
  error: null,
  ready: false,
};

function Probe({ url }: { url: string }) {
  const { canvasRef, isReady, loadError } = usePhotoPipeline(url, EDIT, false);
  state.ready = isReady;
  state.error = loadError;
  return <canvas ref={canvasRef} />;
}

const waitFor = async (check: () => boolean) => {
  for (let i = 0; i < 100 && !check(); i += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: polling for the image to load
    await act(() => new Promise((done) => setTimeout(done, 20)));
  }
};

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

describe("usePhotoPipeline", () => {
  it("takes a new picture on the same canvas, as after an erase", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(<Probe url={picture("#ff0000")} />));
    await waitFor(() => state.ready);
    expect(state.error).toBeNull();
    expect(state.ready).toBe(true);

    act(() => root?.render(<Probe url={picture("#0000ff")} />));
    await waitFor(() => state.ready || state.error !== null);
    expect(state.error).toBeNull();
    expect(state.ready).toBe(true);
  });
});
