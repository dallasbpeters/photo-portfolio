import { expect, it } from "vitest";
import { EMPTY_KIT, MAX_ONBRAND } from "../../../../config/brandKit";
import { withBrandImage } from "../../../../src/boards/panels/BrandImageRow";

/** A board picture goes into the kit's own images, once, within the cap. */

const kit = (own: string[], inherited: string[] = []) => ({
  doc: { ...EMPTY_KIT, onBrand: own },
  resolvedDoc: { ...EMPTY_KIT, onBrand: [...inherited, ...own] },
});

it("adds a picture to the kit's own images", () => {
  expect(withBrandImage(kit(["a"]), "b")?.onBrand).toEqual(["a", "b"]);
});

it("adds nothing the kit already has, its own or its parent's", () => {
  expect(withBrandImage(kit(["a"]), "a")).toBeNull();
  expect(withBrandImage(kit([], ["p"]), "p")).toBeNull();
});

it("adds nothing past the cap", () => {
  const full = Array.from({ length: MAX_ONBRAND }, (_, i) => `u${i}`);
  expect(withBrandImage(kit(full), "new")).toBeNull();
});
