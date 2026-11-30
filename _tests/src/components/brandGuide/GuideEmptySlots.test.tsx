import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { EMPTY_KIT } from "../../../../config/brandKit.js";
import { ColorHub } from "../../../../src/components/brandGuide/GuideColor";
import {
  ImageryHub,
  InUseHub,
  StationeryHub,
} from "../../../../src/components/brandGuide/GuideImagery";

/** A brand not yet worked on: no slot is filled, so no box is drawn. */

it("draws no empty boxes and no empty slot sections", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <ColorHub brand="Test" doc={EMPTY_KIT} />
        <ImageryHub doc={EMPTY_KIT} />
        <StationeryHub doc={EMPTY_KIT} />
        <InUseHub doc={EMPTY_KIT} />
      </MemoryRouter>
    );
    await Promise.resolve();
  });
  expect(host.querySelector(".hub-slot")).toBeNull();
  expect(host.querySelector("#stationery")).toBeNull();
  expect(host.querySelector("#in-use")).toBeNull();
  act(() => root.unmount());
  host.remove();
});
