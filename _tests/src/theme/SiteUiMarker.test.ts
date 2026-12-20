import { expect, it } from "vitest";
import { isSitePath } from "../../../src/theme/SiteUiMarker";

it("dresses the public pages in the site's brand, and no others", () => {
  expect(isSitePath("/")).toBe(true);
  expect(isSitePath("/photo/abc")).toBe(true);
  // A page that only starts with the same letters is still the site's.
  expect(isSitePath("/shared-work")).toBe(true);
});

it("leaves the admin and the client area in their own look", () => {
  expect(isSitePath("/admin")).toBe(false);
  expect(isSitePath("/admin/brand-kits")).toBe(false);
  expect(isSitePath("/shared")).toBe(false);
});

it("keeps a brand's guide page dressed as before", () => {
  expect(isSitePath("/shared/brand/k1")).toBe(true);
});
