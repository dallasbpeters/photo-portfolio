import { expect, it } from "vitest";
import { kitForSlug, kitNameSlug, kitSlugs } from "../../config/kitSlug";

const KITS = [
  { id: "922bd728-a4c5-4d92-9521-b083165c773c", name: "Pretex[t]" },
  { id: "a1000000-0000-4000-8000-000000000000", name: "viaskai" },
  { id: "b2000000-0000-4000-8000-000000000000", name: "Viaskai" },
];

it("reads a name as a short address", () => {
  expect(kitNameSlug("Pretex[t]")).toBe("pretext");
  expect(kitNameSlug("RoleModel Software")).toBe("rolemodel-software");
});

it("keeps slugs distinct, the older id keeping the clean one", () => {
  const slugs = kitSlugs(KITS);
  expect(slugs.get(KITS[1].id)).toBe("viaskai");
  expect(slugs.get(KITS[2].id)).toBe("viaskai-b2000000");
});

it("finds a kit by slug or id", () => {
  expect(kitForSlug(KITS, "pretext")?.id).toBe(KITS[0].id);
  expect(kitForSlug(KITS, KITS[2].id)?.name).toBe("Viaskai");
  expect(kitForSlug(KITS, "nope")).toBeNull();
});
