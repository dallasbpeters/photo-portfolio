import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { type BrandKitDoc, EMPTY_KIT } from "../../../../config/brandKit.js";
import { cleanProps } from "../../../../config/canvasComponentProps.js";
import type { BrandComponent } from "../../../../src/boards/components/model";
import { nodeStarter } from "../../../../src/boards/components/nodeStarters";
import { KitNodePreview } from "../../../../src/components/admin/KitNodePreview";

const kit: BrandKitDoc = {
  ...EMPTY_KIT,
  nodeStyle: { background: "#102030", headerInk: "#ffeedd" },
};

const draft = nodeStarter("note", kit);
const note: BrandComponent = {
  ...draft,
  id: "note-1",
  kitId: "kit",
  props: cleanProps(draft.props),
  updatedAt: "0",
};

it("draws a whiteboard node as a node in the kit's Node styles", () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<KitNodePreview brandDoc={kit} component={note} />));

  const node = host.querySelector(".op-node-view");
  expect(node).not.toBeNull();
  expect(host.querySelector(".op-node-view__title")?.textContent).toBe("Note");
  // The node's own ground is the kit's, not the card layer in its design.
  expect(getComputedStyle(node as Element).backgroundColor).toBe(
    "rgb(16, 32, 48)"
  );
  expect(host.querySelector(".board-item--node")).not.toBeNull();
  act(() => root.unmount());
  host.remove();
});
