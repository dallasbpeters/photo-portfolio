import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { SVG3D_DEFAULTS } from "../../../../src/boards/studio/svg3d/settings";
import { ShaderSection } from "../../../../src/components/brandGuide/GuideShaders";

const STAR =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 4l13.5 29.6 32.3 3.4-24.2 21.7 6.8 31.8L50 74.3 21.6 90.5l6.8-31.8L4.2 37l32.3-3.4z"/></svg>';

it("shows a kit's 3D piece live in the Shaders section", async () => {
  const host = document.createElement("div");
  host.style.cssText = "width:320px;height:240px";
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <ShaderSection
        shaders={[
          {
            id: "m1",
            layers: [],
            model: {
              settings: { ...SVG3D_DEFAULTS } as unknown as Record<
                string,
                unknown
              >,
              svg: STAR,
            },
            name: "Glass star",
          },
        ]}
      />
    )
  );
  const canvas = await expect
    .poll(() => host.querySelector<HTMLCanvasElement>(".kit-model-preview"))
    .not.toBeNull()
    .then(() => host.querySelector(".kit-model-preview") as HTMLCanvasElement);
  // Drawn: the stage has made the canvas its own and put pixels in it.
  await expect.poll(() => canvas.width > 1, { timeout: 5000 }).toBe(true);
  act(() => root.unmount());
  host.remove();
});
