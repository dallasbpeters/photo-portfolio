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

it("waits for the clicked connection and uses its duration and easing", async () => {
  const host = menu();
  const program = JSON.parse(host.dataset.motionVariants ?? "{}");
  Object.assign(program.interactions[0], {
    curve: "linear",
    delay: 30,
    duration: 650,
  });
  host.dataset.motionVariants = JSON.stringify(program);
  const stop = startCanvasVariants(host);
  try {
    host.querySelector("button")?.click();
    expect(host.dataset.activeVariant).toBe("closed");
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(host.dataset.activeVariant).toBe("open");
    expect(
      host.querySelector<HTMLElement>("[data-motion-poses]")?.style
        .transitionDuration
    ).toBe("650ms");
    expect(
      host.querySelector<HTMLElement>("[data-motion-poses]")?.style
        .transitionTimingFunction
    ).toBe("linear");
  } finally {
    stop();
  }
});
