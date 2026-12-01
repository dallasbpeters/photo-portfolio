import { expect, it } from "vitest";
import {
  guideHref,
  guideOrder,
} from "../../../../../src/components/admin/boardEditor/BrandGuideLinks";
import type { BrandKit } from "../../../../../src/services/brandKitService";

const kit = (id: string, name: string, parentId: string | null = null) =>
  ({ id, name, parentId }) as BrandKit;

const KITS = [
  kit("p", "Pretext", "a"),
  kit("v", "viaskai"),
  kit("a", "Askai"),
  kit("r", "RoleModel Software"),
];

it("lists each brand by name, its sub-brands under it", () => {
  expect(guideOrder(KITS, null).map((o) => `${o.depth}:${o.kit.name}`)).toEqual(
    ["0:Askai", "1:Pretext", "0:RoleModel Software", "0:viaskai"]
  );
});

it("puts the board's own brand first", () => {
  expect(guideOrder(KITS, "r").map((o) => o.kit.name)).toEqual([
    "RoleModel Software",
    "Askai",
    "Pretext",
    "viaskai",
  ]);
  expect(guideOrder(KITS, "p")[0]).toEqual({ depth: 0, kit: KITS[0] });
});

it("links each brand to its guide", () => {
  expect(guideHref("r")).toBe("/admin/brand-kits/r/guide");
});
