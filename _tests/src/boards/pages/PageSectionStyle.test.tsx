import "../../../../src/index.css";
import { act } from "react";
import { afterEach, expect, it } from "vitest";
import { page } from "vitest/browser";
import { createConcept } from "../../../../config/conceptDefaults.js";
import {
  cleanup,
  host,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

afterEach(async () => {
  await cleanup();
});

const choose = async (select: string, option: string) => {
  await page.getByRole("combobox", { name: select }).click();
  await page.getByRole("option", { exact: true, name: option }).click();
};

it("lays out the hero and gives a section a gradient fill from the builder", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: [
      {
        anchor: "hero",
        body: "",
        eyebrow: "",
        heading: "Welcome",
        href: "",
        id: "hero",
        linkLabel: "",
        placement: "hero",
      },
    ],
    version: 1,
    width: 900,
  });
  const heading = () =>
    host.querySelector<HTMLElement>(".site-section--hero h1");
  const before = Number.parseFloat(
    getComputedStyle(heading() as Element).fontSize
  );

  await choose("Heading size", "Small");
  expect(latest?.sections?.[0]?.layout?.headingSize).toBe("small");
  const after = Number.parseFloat(
    getComputedStyle(heading() as Element).fontSize
  );
  expect(after).toBeLessThan(before);

  await choose("Text position", "Center");
  const hero = host.querySelector<HTMLElement>(".site-section--hero");
  expect(hero && getComputedStyle(hero).textAlign).toBe("center");

  await choose("Section fill", "Linear gradient");
  expect(latest?.sections?.[0]?.fill?.kind).toBe("linear");
  await act(() => new Promise((done) => requestAnimationFrame(done)));
  expect(
    getComputedStyle(host.querySelector(".site-section--hero") as Element)
      .backgroundImage
  ).toContain("linear-gradient");
});
