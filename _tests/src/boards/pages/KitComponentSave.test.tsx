import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { SWRConfig } from "swr";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { EMPTY_KIT } from "../../../../config/brandKit.js";
import { createStatefulComponent } from "../../../../config/componentStates.js";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { ConceptStyle } from "../../../../config/conceptStyle.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import { ActiveBrandProvider } from "../../../../src/boards/brand/ActiveBrand";
import { PageCanvasEditor } from "../../../../src/boards/pages/PageCanvasEditor";
import { frame } from "../../../../src/boards/pages/pageCanvasTestHarness";
import {
  type BrandKit,
  brandKitsApi,
} from "../../../../src/services/brandKitService";

it("sends a component designed on the page back to the kit, its hover state and trigger included", async () => {
  const id = "12345678-1234-1234-1234-123456789012";
  const cta: ConceptStyle = { id: "cta", kind: "group", look: {}, name: "CTA" };
  const kit: BrandKit = {
    createdAt: "",
    doc: { ...EMPTY_KIT, componentStyles: [cta] },
    id,
    inherited: [],
    name: "Pretex[t]",
    parentId: null,
    parentName: null,
    resolvedDoc: { ...EMPTY_KIT, componentStyles: [cta] },
    updatedAt: "",
    version: 1,
    versionCount: 1,
    versionId: null,
  };
  vi.spyOn(brandKitsApi, "list").mockResolvedValue([kit]);
  const save = vi
    .spyOn(brandKitsApi, "saveComponentStyle")
    .mockImplementation(() => Promise.resolve(kit));
  const component = createStatefulComponent();
  component.styleId = "cta";
  component.group = {
    elements: ["Rest", "Hover"].map((name) => ({
      ...createConceptElement("button"),
      stateName: name,
      text: name,
    })),
    stateful: true,
    triggers: [{ from: 0, on: "hover", to: 1 }],
  };
  const design: PageDesign = {
    boxes: { [component.id]: { height: 60, width: 200, x: 20, y: 20 } },
    concept: { ...createConcept(), elements: [component] },
    height: 400,
    kitId: id,
    version: 1,
    width: 900,
  };
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  function Editor() {
    const [current, setCurrent] = useState(design);
    return (
      <PageCanvasEditor
        frame={{ ...frame, config: { pageDesign: current } }}
        onChange={setCurrent}
        onClose={() => undefined}
      />
    );
  }
  try {
    await act(() =>
      root.render(
        <SWRConfig value={{ dedupingInterval: 0, provider: () => new Map() }}>
          <ActiveBrandProvider boardId="kit-save-test">
            <Editor />
          </ActiveBrandProvider>
        </SWRConfig>
      )
    );
    const layer = host.querySelector<HTMLButtonElement>(
      `[data-layer-id="${component.id}"]`
    );
    await act(() => layer?.click());
    await page.getByRole("button", { name: "Update CTA in the kit" }).click();
    await expect.poll(() => save.mock.calls.length).toBe(1);
    const [kitId, style] = save.mock.calls[0] ?? [];
    expect(kitId).toBe(id);
    expect(style?.id).toBe("cta");
    expect(style?.look.groupContents?.stateful).toBe(true);
    expect(style?.look.groupContents?.triggers).toEqual([
      { from: 0, on: "hover", to: 1 },
    ]);
    expect(style?.look.groupContents?.elements.map((v) => v.stateName)).toEqual(
      ["Rest", "Hover"]
    );
  } finally {
    await act(() => root.unmount());
    host.remove();
    vi.restoreAllMocks();
  }
});
