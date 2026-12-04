import { act } from "react";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { cleanPageDesign } from "../../../../config/pageDesign.js";
import {
  cleanup,
  host,
  kit,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

vi.mock("../../../../src/boards/brand/ActiveBrand", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({ kit, kits: [kit] }),
}));

afterEach(cleanup);

const url = "https://framer.com/m/Arc-1oMe.js";

it("adds a Framer component from its link and edits its properties", async () => {
  await page.viewport(1440, 900);
  await mount();
  // The real component would load from framer.com and report its own controls
  // (or a failure) at a network-dependent moment. Blank each frame as soon as
  // it is added, so only the controls this test sends are seen.
  const blankFrames = new MutationObserver(() => {
    for (const frame of host.querySelectorAll<HTMLIFrameElement>(
      "iframe.concept-framer:not([data-stub])"
    )) {
      frame.dataset.stub = "";
      frame.srcdoc = "<!doctype html><title>stub</title>";
    }
  });
  blankFrames.observe(host, { childList: true, subtree: true });
  onTestFinished(() => blankFrames.disconnect());
  await act(() => page.getByText("Framer components", { exact: true }).click());
  await userEvent.fill(
    page.getByRole("textbox", { name: "Component link" }),
    `${url}#copied`
  );
  await act(() =>
    page.getByRole("button", { name: "Add Framer component" }).click()
  );
  const saved = cleanPageDesign(latest);
  expect(saved?.concept.elements[0]).toMatchObject({
    framer: { name: "Arc", props: {}, url },
    kind: "framer",
  });
  // It is drawn in a sandboxed frame of its own.
  await vi.waitFor(() =>
    expect(
      host.querySelector("iframe.concept-framer")?.getAttribute("sandbox")
    ).toBe("allow-scripts allow-popups")
  );

  // Selected, its properties show once the frame reports its controls.
  await act(() =>
    page.getByRole("button", { exact: true, name: "Move Arc" }).click()
  );
  await expect
    .element(page.getByText("Its properties show here once it loads"))
    .toBeVisible();
  await act(async () => {
    const frame = host.querySelector<HTMLIFrameElement>(
      "iframe.concept-framer"
    );
    window.dispatchEvent(
      new MessageEvent("message", {
        data: {
          controls: {
            label: { defaultValue: "Go", title: "Label", type: "string" },
            on: { title: "Spin", type: "boolean" },
          },
          status: "ready",
          type: "framer-controls",
          url,
        },
        source: frame?.contentWindow,
      })
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  await userEvent.fill(page.getByRole("textbox", { name: "Label" }), "Hello");
  await act(() => page.getByText("Spin", { exact: true }).click());
  expect(latest?.concept.elements[0]?.framer?.props).toEqual({
    label: "Hello",
    on: true,
  });
});
