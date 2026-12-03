import { expect, it } from "vitest";
import { startCanvasVariants } from "../../../../src/boards/components/canvasVariantPlayer";

function menu() {
  const host = document.createElement("div");
  host.dataset.motionVariants = JSON.stringify({
    initial: "closed",
    interactions: [
      { from: "closed", source: "menu", to: "open" },
      { from: "open", source: "dismiss", to: "closed" },
    ],
  });
  for (const key of ["menu", "dismiss"]) {
    const layer = document.createElement("div");
    const pose = (visible: boolean) => ({
      opacity: visible ? 1 : 0,
      transform: "none",
    });
    layer.dataset.motionPoses = JSON.stringify({
      closed: pose(key === "menu"),
      open: pose(key === "dismiss"),
    });
    const button = document.createElement("button");
    button.dataset.motionSource = key;
    layer.append(button);
    host.append(layer);
  }
  return host;
}

it("switches only the clicked instance and returns focus to the visible action", () => {
  const a = menu();
  const b = menu();
  document.body.append(a, b);
  const disconnect = [startCanvasVariants(a), startCanvasVariants(b)];
  try {
    const [open, close] = a.querySelectorAll("button");
    open.focus();
    open.click();
    expect(a.dataset.activeVariant).toBe("open");
    expect(document.activeElement).toBe(close);
    expect(open.parentElement?.inert).toBe(true);
    expect(b.dataset.activeVariant).toBe("closed");
    close.click();
    expect(a.dataset.activeVariant).toBe("closed");
    expect(document.activeElement).toBe(open);
  } finally {
    for (const stop of disconnect) {
      stop();
    }
    a.remove();
    b.remove();
  }
});
