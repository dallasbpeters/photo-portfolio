import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { sanitizeGuidelines } from "../../../../config/brandGuidelines.js";
import { type BrandKitDoc, EMPTY_KIT } from "../../../../config/brandKit.js";
import {
  LogoHub,
  TypeHub,
} from "../../../../src/components/brandGuide/GuideLogoType";

const LOGO =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='80'/>";

const render = async (doc: BrandKitDoc, Hub = LogoHub) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <Hub doc={doc} />
      </MemoryRouter>
    );
    await Promise.resolve();
  });
  return host;
};

const kit = (minWidth: number, label = "Wordmark"): BrandKitDoc => ({
  ...EMPTY_KIT,
  logos: [{ clearSpace: 0.5, label, minWidth, rules: "", url: LOGO }],
});

const sizes = (host: HTMLElement) =>
  [...host.querySelectorAll(".hub-size__px")].map((n) => n.textContent);

it("shows no empty boxes: On grounds and In use wait for a placed picture", async () => {
  const host = await render(kit(0));
  expect(host.querySelector(".hub-grounds")).toBeNull();
  expect(host.querySelector(".hub-slot")).toBeNull();
  expect(
    [...host.querySelectorAll(".hub-block__label")].map((l) => l.textContent)
  ).not.toContain("In use");
});

it("shows a full logo no smaller than 96px when the kit sets no real width", async () => {
  expect(sizes(await render(kit(24)))).toEqual([
    "96px · smallest",
    "192px",
    "384px",
  ]);
  expect(sizes(await render(kit(24, "Icon")))[0]).toBe("32px · smallest");
});

it("shows a logo's usage rules under it, and nothing when it has none", async () => {
  const doc = kit(140);
  const [logo] = doc.logos;
  const withRules: BrandKitDoc = logo
    ? { ...doc, logos: [{ ...logo, rules: "  Use on light grounds.  " }] }
    : doc;
  const host = await render(withRules);
  expect(host.querySelector(".hub-logo__rules")?.textContent).toBe(
    "Use on light grounds."
  );
  const bare = await render(kit(140));
  expect(bare.querySelector(".hub-logo__rules")).toBeNull();
});

it("keeps a width the kit chose", async () => {
  expect(sizes(await render(kit(140)))[0]).toBe("140px · smallest");
});

const face = (name: string, role: string) => ({
  name,
  ref: `g:${name}`,
  role,
  weights: [400, 700],
});

const typeKit = (
  names: string[],
  typography: Record<string, unknown> = {}
): BrandKitDoc => ({
  ...EMPTY_KIT,
  guidelines: sanitizeGuidelines({ story: "A story.", typography }),
  typefaces: names.map((n, i) => face(n, i === 0 ? "Headlines" : "Body")),
});

const REASONS = {
  approach: "Editorial confidence over neutral clarity.",
  faces: [
    { name: "Fraunces", use: "Headlines only.", why: "Soft, warm serifs." },
    {
      name: "Inter",
      use: "Body and UI.",
      why: "Open and even at small sizes.",
    },
  ],
  pairing: "An expressive serif over a quiet sans.",
};

const labels = (host: HTMLElement) =>
  [...host.querySelectorAll(".hub-block__label")].map((l) => l.textContent);

it("sets each face's reason beside it, with the stance and the pairing", async () => {
  const host = await render(typeKit(["Fraunces", "Inter"], REASONS), TypeHub);
  expect(
    [...host.querySelectorAll(".hub-face__why")].map((n) => n.textContent)
  ).toEqual(["Soft, warm serifs.", "Open and even at small sizes."]);
  expect(host.textContent).toContain(REASONS.approach);
  expect(labels(host)).toContain("Pairing");
  expect(host.querySelector(".guide-empty")).toBeNull();
});

it("leaves out the stance and pairing once the faces have changed", async () => {
  const host = await render(
    typeKit(["Fraunces", "Inter", "Space Mono"], REASONS),
    TypeHub
  );
  expect(host.querySelectorAll(".hub-face__why")).toHaveLength(2);
  expect(host.textContent).not.toContain(REASONS.approach);
  expect(labels(host)).not.toContain("Pairing");
  expect(host.querySelector(".guide-empty")?.textContent).toContain(
    "faces changed"
  );
});

it("asks for the reasons when none were written", async () => {
  const host = await render(typeKit(["Inter"]), TypeHub);
  expect(host.querySelector(".hub-face__reason")).toBeNull();
  expect(host.querySelector(".guide-empty")?.textContent).toContain(
    "No reasons for these faces yet"
  );
});
