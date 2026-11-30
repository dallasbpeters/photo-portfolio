import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { type BrandKitDoc, EMPTY_KIT } from "../../../../config/brandKit.js";
import { LogoHub } from "../../../../src/components/brandGuide/GuideLogoType";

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

it("keeps a width the kit chose", async () => {
  expect(sizes(await render(kit(140)))[0]).toBe("140px · smallest");
});
