import "../../../../src/index.css";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { createConcept } from "../../../../config/conceptDefaults.js";
import { cleanPageSections } from "../../../../config/pageSections.js";
import { designedSection } from "../../../../config/sectionDesigns.js";
import {
  cleanup,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

const asked: { before: string[]; note: string; words: { text: string }[] }[] =
  [];

vi.mock("../../../../src/services/brandKitService", async (original) => {
  const real =
    await original<typeof import("../../../../src/services/brandKitService")>();
  return {
    ...real,
    brandKitsApi: {
      ...real.brandKitsApi,
      writeSection: (_kitId: string | null, req: (typeof asked)[number]) => {
        asked.push(req);
        return Promise.resolve(
          req.words.map((w) => (w.text ? `Written: ${w.text}` : ""))
        );
      },
    },
  };
});

afterEach(async () => {
  asked.length = 0;
  await cleanup();
});

const base = {
  anchor: "pricing",
  body: "",
  eyebrow: "",
  heading: "New section",
  href: "",
  id: "pricing",
  linkLabel: "",
  placement: "section" as const,
};

it("rewrites a section's words for the page, with the sections before it, and keeps its components", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      { ...base, anchor: "work", heading: "Our work", id: "work" },
      designedSection(base, "pricing", null),
    ]),
    version: 1 as const,
    width: 900,
  });
  await page.getByRole("combobox", { name: "Edit section" }).click();
  await page.getByRole("option", { exact: true, name: "Pick a plan" }).click();
  await page
    .getByRole("textbox", { name: "What it should say (optional)" })
    .fill("three packages");
  await page.getByRole("button", { name: "Write for this page" }).click();
  await expect
    .poll(() => latest?.sections?.[1]?.heading)
    .toBe("Written: Pick a plan");
  const [request] = asked;
  expect(request?.before).toEqual(["Our work"]);
  expect(request?.note).toBe("three packages");
  const kinds = (s?: { slot?: { elements: { kind: string }[] } }) =>
    s?.slot?.elements.map((e) => e.kind);
  expect(kinds(latest?.sections?.[1])).toEqual(
    kinds(designedSection(base, "pricing", null))
  );
  expect(latest?.sections?.[0]?.heading).toBe("Our work");
});

it("writes a new section in a design for the page as it is added", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      { ...base, anchor: "work", heading: "Our work", id: "work" },
    ]),
    version: 1 as const,
    width: 900,
  });
  await page.getByRole("combobox", { name: "New section design" }).click();
  await page.getByRole("option", { exact: true, name: "FAQ" }).click();
  await page.getByRole("button", { name: "Add page section" }).click();
  await expect
    .poll(() => latest?.sections?.[1]?.heading)
    .toBe("Written: Questions, answered");
  expect(asked[0]?.before).toEqual(["Our work"]);
});
