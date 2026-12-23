import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { FONT_CHOICES } from "../../../../config/theme.js";
import { AppFontList } from "../../../../src/components/admin/AppFontList";

const fonts = vi.hoisted(() => ({
  loadFont: vi.fn(() => Promise.resolve()),
  loadFontFace: vi.fn(() => Promise.resolve()),
}));
vi.mock("../../../../src/theme/fonts", () => fonts);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const frames = () =>
  new Promise((resolve) =>
    requestAnimationFrame(() => setTimeout(resolve, 50))
  );

it("loads one weight of only the names in view, not every family", async () => {
  const host = document.createElement("div");
  host.style.cssText = "height:120px;overflow:auto";
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(<AppFontList onAdd={() => undefined} taken={new Set()} />)
  );
  await frames();

  expect(fonts.loadFont).not.toHaveBeenCalled();
  const first = fonts.loadFontFace.mock.calls.length;
  expect(first).toBeGreaterThan(0);
  expect(first).toBeLessThan(FONT_CHOICES.length);

  // Scrolled to the end: the last names load then, once each.
  host.scrollTop = host.scrollHeight;
  await frames();
  const ids = fonts.loadFontFace.mock.calls.map((c) => (c as unknown[])[0]);
  expect(ids).toContain(FONT_CHOICES.at(-1)?.id);
  expect(new Set(ids).size).toBe(ids.length);

  act(() => root.unmount());
  host.remove();
});
