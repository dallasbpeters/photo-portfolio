import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import "../../../../../src/index.css";
import { EMPTY_KIT } from "../../../../../config/brandKit.js";
import type { KitShader } from "../../../../../config/kitShaders.js";
import { SVG3D_DEFAULTS } from "../../../../../src/boards/studio/svg3d/settings";
import { ConfirmProvider } from "../../../../../src/components/admin/ConfirmProvider";

/**
 * "Save to brand shaders" with a kit shader behind the solid: the piece is
 * saved with that shader's layers, so it plays behind it in the guide. The
 * kit is stood in; nothing reaches a real database.
 */

const saved = vi.hoisted(() => ({
  existing: [] as KitShader[],
  shaders: [] as KitShader[],
}));

vi.mock("../../../../../src/boards/brand/ActiveBrand", () => ({
  useActiveBrand: () => ({ kit: { id: "k1", name: "viaskai" } }),
  useBrandSwatches: () => null,
}));

vi.mock("../../../../../src/services/brandKitService", () => ({
  brandKitsApi: {
    get: () =>
      Promise.resolve({
        doc: { ...EMPTY_KIT, shaders: saved.existing },
        id: "k1",
      }),
    save: (_id: string, doc: { shaders: KitShader[] }) => {
      saved.shaders = doc.shaders;
      return Promise.resolve({ doc, id: "k1" });
    },
  },
}));

const { Svg3dExports } = await import(
  "../../../../../src/boards/studio/svg3d/Svg3dExports"
);

const plasma: KitShader = {
  id: "s1",
  imageFit: "cover",
  layers: [{ id: "p", name: "Plasma", props: { speed: 2 } }],
  name: "Plasma",
};

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

it("saves the shader behind the solid with the 3D piece", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <ConfirmProvider>
        <Svg3dExports
          backShader={plasma}
          disabled={false}
          name="Star"
          settings={() => ({
            ...SVG3D_DEFAULTS,
            autoRotate: false,
            background: "shader",
            bgShader: "s1",
          })}
          stage={() => null}
          svg="<svg/>"
        />
      </ConfirmProvider>
    )
  );
  const save = [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Save to brand shaders")
  ) as HTMLButtonElement;
  await userEvent.click(save);
  const confirm = await vi.waitFor(() => {
    const found = [...document.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Save to brand"
    );
    if (!found) {
      throw new Error("no prompt");
    }
    return found;
  });
  await userEvent.click(confirm);

  await vi.waitFor(() => expect(saved.shaders).toHaveLength(1));
  const [piece] = saved.shaders;
  expect(piece?.model?.svg).toBe("<svg/>");
  // Spin off in the Studio: it stands still in the guide too.
  expect(piece?.model?.settings.autoRotate).toBe(false);
  expect(piece?.layers).toEqual(plasma.layers);
  expect(piece?.imageFit).toBe("cover");
  // A copy: changing the kit's shader later leaves the piece's alone.
  expect(piece?.layers).not.toBe(plasma.layers);
});

it("updates a piece opened from the brand in place, without asking a name", async () => {
  const old: KitShader = {
    id: "p1",
    layers: [],
    model: { settings: {}, svg: "<svg>old</svg>" },
    name: "Glass mark",
  };
  saved.existing = [plasma, old];
  saved.shaders = [];
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <ConfirmProvider>
        <Svg3dExports
          backShader={null}
          disabled={false}
          name="Glass mark"
          opened={{ id: "p1", name: "Glass mark" }}
          settings={() => SVG3D_DEFAULTS}
          stage={() => null}
          svg="<svg>new</svg>"
        />
      </ConfirmProvider>
    )
  );
  const update = [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Update Glass mark")
  ) as HTMLButtonElement;
  await userEvent.click(update);
  await vi.waitFor(() => expect(saved.shaders).toHaveLength(2));
  expect(saved.shaders.map((s) => s.id)).toEqual(["s1", "p1"]);
  expect(saved.shaders[1]?.model?.svg).toBe("<svg>new</svg>");
  expect(saved.shaders[1]?.name).toBe("Glass mark");
  saved.existing = [];
});
