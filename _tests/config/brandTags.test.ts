import { expect, it } from "vitest";
import {
  brandTag,
  isBrandTag,
  kitIdOfTag,
  tagLabel,
} from "../../config/brandTags";
import { cleanTags } from "../../config/frameInventory";

const KIT = "22B8531F-D594-4AEB-83BF-5FF9868BD385";
const kits = [{ id: KIT.toLowerCase(), name: "Pretext" }];

it("makes a brand tag that survives tag cleaning", () => {
  const tag = brandTag(KIT);
  expect(cleanTags([tag])).toEqual([tag]);
  expect(kitIdOfTag(tag)).toBe(KIT.toLowerCase());
  expect(isBrandTag(tag)).toBe(true);
  expect(isBrandTag("print")).toBe(false);
});

it("reads a brand tag by its kit's name, other tags as they are", () => {
  expect(tagLabel(brandTag(KIT), kits)).toBe("Brand: Pretext");
  expect(tagLabel("brand:gone", kits)).toBe("Brand: a removed brand");
  expect(tagLabel("print", kits)).toBe("print");
});
