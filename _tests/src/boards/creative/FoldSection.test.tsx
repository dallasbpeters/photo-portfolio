import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { FoldSection } from "../../../../src/boards/creative/FoldSection";

/** A panel section folds to its title, and stays as it was left. */

afterEach(() => localStorage.removeItem("creative-editor:fold:test-fold"));

const mount = async () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  await act(() =>
    root.render(
      <FoldSection id="test-fold" title="Layers">
        <p>inside</p>
      </FoldSection>
    )
  );
  return { host, unmount: () => act(() => root.unmount()) };
};

it("folds and opens from its title, and remembers it", async () => {
  const first = await mount();
  const toggle = first.host.querySelector("button");
  expect(toggle?.getAttribute("aria-expanded")).toBe("true");
  expect(first.host.textContent).toContain("inside");
  await act(() => toggle?.click());
  expect(toggle?.getAttribute("aria-expanded")).toBe("false");
  expect(first.host.textContent).not.toContain("inside");
  await first.unmount();

  const again = await mount();
  expect(again.host.textContent).not.toContain("inside");
  await again.unmount();
});
