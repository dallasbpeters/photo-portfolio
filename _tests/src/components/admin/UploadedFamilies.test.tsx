import archivo from "@fontsource/archivo/files/archivo-latin-600-normal.woff2?url";
import publicSans from "@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2?url";
import { expect, it, vi } from "vitest";
import { EMPTY_KIT } from "../../../../config/brandKit.js";
import { fontFaceCss, mergeFontSheets } from "../../../../config/fontUpload.js";

vi.mock("../../../../src/services/uploadFontFamily", () => ({
  mergeUploadedFamily: vi.fn(async () => ({
    ref: "u:abc123/brand-fonts/aspekta-joined.css:Aspekta",
    weights: [300, 600],
  })),
}));

const { combineUploads, repeatedUploads } = await import(
  "../../../../src/components/admin/UploadedFamilies"
);

const cut = (weight: number, url: string) => ({
  format: "woff2",
  style: "normal" as const,
  url,
  weight,
});

it("joins a family's stylesheets, keeping every weight, the later one winning", () => {
  const { css, weights } = mergeFontSheets([
    fontFaceCss("Aspekta", [cut(300, "https://x/a-300-old.woff2")]),
    fontFaceCss("Aspekta", [cut(600, "https://x/a-600.woff2")]),
    fontFaceCss("Aspekta", [cut(300, "https://x/a-300-new.woff2")]),
  ]);
  expect(weights).toEqual([300, 600]);
  expect(css).toContain("a-300-new");
  expect(css).not.toContain("a-300-old");
  expect(css).toContain("a-600");
});

it("draws each weight of a joined family from its own file", async () => {
  // Two weights uploaded apart, with plainly different files.
  const { css } = mergeFontSheets([
    fontFaceCss("Joined Test", [cut(400, publicSans)]),
    fontFaceCss("Joined Test", [cut(700, archivo)]),
  ]);
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);
  // The face the browser uses for each weight: its own file, not one
  // face stretched to both.
  const [regular] = await document.fonts.load('400 40px "Joined Test"');
  const [bold] = await document.fonts.load('700 40px "Joined Test"');
  expect(regular?.weight).toBe("400");
  expect(bold?.weight).toBe("700");
  expect(bold).not.toBe(regular);
  expect(bold?.status).toBe("loaded");
  style.remove();
});

it("joins a kit's uploads of one family into its first typeface", async () => {
  const face = (ref: string, weights: number[], role = "") => ({
    name: "Aspekta",
    ref,
    role,
    weights,
  });
  const doc = {
    ...EMPTY_KIT,
    typefaces: [
      face("u:abc123/brand-fonts/aspekta-a.css:Aspekta", [300], "headline"),
      { name: "Geist", ref: "g:Geist", role: "body", weights: [400] },
      face("u:abc123/brand-fonts/aspekta-b.css:Aspekta", [600]),
    ],
  };
  expect(repeatedUploads(doc)).toEqual(["Aspekta"]);
  const joined = await combineUploads(doc, "Aspekta");
  expect(joined.typefaces.map((f) => f.name)).toEqual(["Aspekta", "Geist"]);
  expect(joined.typefaces[0]).toMatchObject({
    ref: "u:abc123/brand-fonts/aspekta-joined.css:Aspekta",
    role: "headline",
    weights: [300, 600],
  });
  expect(joined.typefaces[0]?.id).toBeTruthy();
  expect(repeatedUploads(joined)).toEqual([]);
});
