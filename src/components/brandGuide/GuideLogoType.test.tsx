import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { type BrandKitDoc, EMPTY_KIT } from "../../../config/brandKit.js";
import { LogoHub } from "./GuideLogoType";

const LOGO =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='80'/>";

const render = async (doc: BrandKitDoc) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <LogoHub doc={doc} />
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

it("puts the logo on grounds made on a canvas, four slots", async () => {
  const host = await render(kit(0));
  const hints = [...host.querySelectorAll(".hub-grounds .hub-slot__hint")];
  expect(hints.map((h) => h.querySelector("strong")?.textContent)).toEqual([
    "Logo · On ground 1",
    "Logo · On ground 2",
    "Logo · On ground 3",
    "Logo · On ground 4",
  ]);
});

it("shows a full logo no smaller than 96px when the kit sets no real width", async () => {
  expect(sizes(await render(kit(24)))).toEqual([
    "96px · smallest",
    "192px",
    "384px",
  ]);
  expect(sizes(await render(kit(24, "Icon")))[0]).toBe("32px · smallest");
});

it("keeps a width the kit chose", async () => {
  expect(sizes(await render(kit(140)))[0]).toBe("140px · smallest");
});
