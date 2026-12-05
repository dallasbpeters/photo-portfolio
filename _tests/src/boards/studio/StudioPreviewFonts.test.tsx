import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { logoTypeTool } from "../../../../src/boards/studio/generators/logoType";
import { fontReady } from "../../../../src/boards/studio/generators/vectorType";
import { StudioPreview } from "../../../../src/boards/studio/StudioPreview";
import { defaultsOf } from "../../../../src/boards/studio/tools";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

it("redraws an SVG preview once its typeface has loaded", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const ctx = { height: 300, image: null, palette: ["#00ab8c"], width: 900 };
  const values = defaultsOf(logoTypeTool.params);
  act(() =>
    root.render(<StudioPreview ctx={ctx} tool={logoTypeTool} values={values} />)
  );
  await act(async () => {
    await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  });
  const src = host.querySelector("img")?.getAttribute("src") ?? "";
  expect(decodeURIComponent(src)).toContain("<path");
  act(() => root.unmount());
  host.remove();
});
