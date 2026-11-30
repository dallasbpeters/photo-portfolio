import { describe, expect, it } from "vitest";
import type { BrandKitDoc } from "../../../../config/brandKit.js";
import { cleanProps } from "../../../../config/canvasComponentProps.js";
import {
  NODE_ROLES,
  nodePortsOf,
  nodeRoleOf,
  ROLE_SLOT,
  slotsOf,
} from "../../../../config/componentNodes.js";
import { nodeStarter } from "../../../../src/boards/components/nodeStarters";

const doc = {
  palette: [
    { name: "Paper", role: "paper", value: "#fbfaf7" },
    { name: "Ink", role: "ink", value: "#0e1318" },
    { name: "Signal", role: "brand", value: "#a7f175" },
  ],
  typefaces: [],
} as unknown as BrandKitDoc;

describe("a new whiteboard node from the kit", () => {
  for (const role of NODE_ROLES) {
    it(`builds a ${role} node whose slots survive saving`, () => {
      const draft = nodeStarter(role, doc);
      const saved = { ...draft, props: cleanProps(draft.props) };
      expect(nodeRoleOf(saved)).toBe(role);
      // The behaviour its role is built around, wired out as a port.
      expect(slotsOf(saved).some((p) => p.slot === ROLE_SLOT[role])).toBe(true);
      expect(nodePortsOf(saved).length).toBeGreaterThan(0);
      // Every slot names a layer the node has.
      const lids = new Set(draft.layers.map((l) => l.lid));
      for (const p of saved.props) {
        expect(lids.has(p.lid)).toBe(true);
      }
    });
  }

  it("is drawn in the kit's own colors", () => {
    const card = nodeStarter("note", doc).layers.find((l) => l.lid === "card");
    expect(card?.config?.fill).toBe("#fbfaf7");
  });
});
