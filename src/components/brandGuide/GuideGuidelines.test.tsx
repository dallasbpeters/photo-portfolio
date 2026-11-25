import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import "../../index.css";
import "./BrandGuide.css";
import { EMPTY_KIT } from "../../../config/brandKit.js";
import { GUIDE_LAYOUTS } from "../../boards/studio/layouts/guideLayouts";
import type { BrandKit } from "../../services/brandKitService";
import { GuideGuidelines } from "./GuideGuidelines";
import { drawGuide, guidePdf, themeFor } from "./guidePages";
import { guideTheme } from "./guideTheme";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const palette = [
  ["Primary", "#0048b0", "button"],
  ["Accent", "#00c298", "accent"],
  ["Ink", "#d6d6d6", "ink"],
  ["Background", "#101010", "background"],
].map(([name = "", value = "", role = ""]) => ({ name, role, value }));

const kit = {
  id: "k1",
  name: "dallaspeters.com",
  resolvedDoc: {
    ...EMPTY_KIT,
    palette,
    voice: "Straight to the point. No small talk. Tell it like it is.",
    websites: ["https://dallaspeters.com"],
  },
  updatedAt: "2026-11-25",
  version: 1,
} as unknown as BrandKit;

it("reads a dark kit as dark, a light one as light", () => {
  expect(themeFor(kit)).toBe("dark");
  const light = {
    ...kit,
    resolvedDoc: {
      ...kit.resolvedDoc,
      palette: [{ name: "Background", role: "background", value: "#fafafa" }],
    },
  } as BrandKit;
  expect(themeFor(light)).toBe("light");
});

it("shows every guideline page, drawn from the kit, on the brand guide", async () => {
  const host = document.createElement("div");
  Object.assign(host.style, guideTheme(kit.resolvedDoc.palette));
  host.style.cssText += ";padding:24px;width:1100px;background:var(--guide-bg)";
  document.body.style.margin = "0";
  document.body.append(host);
  act(() => createRoot(host).render(<GuideGuidelines kit={kit} />));
  await expect
    .poll(() => host.querySelectorAll("img").length, { timeout: 15_000 })
    .toBe(GUIDE_LAYOUTS.length);
  const colour = host.querySelector<HTMLImageElement>(
    'img[alt^="Colour page"]'
  );
  const svg = decodeURIComponent(colour?.src.split(",")[1] ?? "");
  for (const { value } of palette) {
    expect(svg).toContain(`fill="${value}"`);
  }
  host.remove();
});

it("puts every page and the print files in one PDF, the print files at paper size", async () => {
  const { pages, print } = await drawGuide(kit);
  expect(print.map((p) => [p.pt.w, p.pt.h])).toEqual([
    [252, 144],
    [252, 144],
    [612, 792],
  ]);
  const pdf = await guidePdf(pages, print);
  const text = new TextDecoder("latin1").decode(await pdf.arrayBuffer());
  expect(text.startsWith("%PDF-1.4")).toBe(true);
  expect(text).toContain(`/Count ${pages.length + print.length}`);
  expect(text).toContain("/MediaBox [0 0 252.00 144.00]");
  expect(text).toContain("/MediaBox [0 0 612.00 792.00]");
}, 60_000);
