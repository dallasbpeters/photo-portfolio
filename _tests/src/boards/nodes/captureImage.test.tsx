import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type { BoardItem } from "../../../../src/types";
import "../../../../src/index.css";
import { captureImageItem } from "../../../../src/boards/nodes/captureImage";

vi.mock("../../../../src/theme/SiteSettingsProvider", () => ({
  useSiteSettings: () => ({ settings: { theme: { accent: "#c4421a" } } }),
}));

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const browser = (config: Record<string, unknown>): BoardItem =>
  ({
    config,
    height: 640,
    id: "browser-1",
    kind: "op",
    nodeType: "browser",
    width: 760,
    x: 100,
    y: 50,
    z: 3,
  }) as unknown as BoardItem;

const SHOT = {
  captureHeight: 5400,
  captureUrl: "https://blob.test/shot.jpg",
  captureWidth: 2880,
  pageUrl: "https://example.com",
  title: "Example",
};

it("puts a screenshot out as a full-resolution picture beside its node", () => {
  const item = captureImageItem(browser(SHOT), [browser(SHOT)]);
  expect(item).toMatchObject({
    body: "Example",
    imageUrl: "https://blob.test/shot.jpg",
    kind: "reference",
    x: 100 + 760 + 48,
    y: 50,
    z: 4,
  });
  // A Retina capture is shown at one to one: 2880 pixels across 1440.
  expect([item?.width, item?.height]).toEqual([1440, 2700]);
});

it("keeps a narrow capture at its own size, and ignores anything else", () => {
  const small = captureImageItem(
    browser({ ...SHOT, captureHeight: 600, captureWidth: 800 }),
    []
  );
  expect([small?.width, small?.height]).toEqual([800, 600]);
  expect(captureImageItem(browser({}), [])).toBeNull();
  expect(
    captureImageItem(
      { ...browser(SHOT), nodeType: "standard" } as BoardItem,
      []
    )
  ).toBeNull();
});

it("offers Place full size in the Tools menu, and calls it", async () => {
  const { BrowserNode } = await import(
    "../../../../src/boards/nodes/BrowserNode"
  );
  const place = vi.fn();
  const host = document.createElement("div");
  host.style.cssText = "width:760px;height:640px";
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <BrowserNode
        item={browser({ ...SHOT, captureUrl: "https://blob.test/x.jpg" })}
        onConfigChange={() => undefined}
        onPlaceImage={place}
        readOnly={false}
      />
    )
  );
  await page.getByRole("button", { name: "Tools" }).click();
  const item = page.getByRole("menuitem", { name: "Place full size" });
  await expect.element(item).toBeVisible();
  await item.click();
  expect(place).toHaveBeenCalledTimes(1);
  act(() => root.unmount());
  host.remove();
});
