import { describe, expect, it } from "vitest";
import {
  usesKitPaints,
  withKitPaints,
} from "../../../api/_lib/boardKitPaints.js";
import { EMPTY_KIT } from "../../../config/brandKit.js";

const kit = {
  id: "922bd728-a4c5-4d92-9521-b083165c773c",
  resolvedDoc: {
    ...EMPTY_KIT,
    palette: [
      { id: "hnp52d", name: "Primary", role: "primary", value: "#030064" },
    ],
  },
};
const old = `var(--kit-${kit.id}-hnp52d, #3f69db)`;

describe("board kit paints", () => {
  it("brings a saved fallback up to the kit's current color", () => {
    const items = [{ config: { layers: [{ fill: old }] } }];
    expect(withKitPaints(items, [kit])[0].config.layers[0].fill).toBe(
      `var(--kit-${kit.id}-hnp52d, #030064)`
    );
  });

  it("leaves colors from kits it doesn't have, and plain colors, alone", () => {
    const items = [
      { color: "var(--kit-other-kit-hnp52d, #3f69db)", fill: "#123456" },
    ];
    expect(withKitPaints(items, [kit])).toBe(items);
  });

  it("tells whether anything is tied to a kit color", () => {
    expect(usesKitPaints([{ fill: old }])).toBe(true);
    expect(usesKitPaints([{ fill: "#123456" }])).toBe(false);
  });
});
