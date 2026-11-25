import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import "../../index.css";
import "./BrandGuide.css";
import { EMPTY_KIT } from "../../../config/brandKit.js";
import type { BrandKit } from "../../services/brandKitService";
import { GuideGuidelines, themeFor } from "./GuideGuidelines";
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
    .toBe(7);
  const colour = host.querySelector<HTMLImageElement>(
    'img[alt^="Colour page"]'
  );
  const svg = decodeURIComponent(colour?.src.split(",")[1] ?? "");
  for (const { value } of palette) {
    expect(svg).toContain(`fill="${value}"`);
  }
  host.remove();
});
