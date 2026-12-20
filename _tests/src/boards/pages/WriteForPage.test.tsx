import { act } from "react";
import "../../../../src/index.css";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { createConcept } from "../../../../config/conceptDefaults.js";
import { cleanPageSections } from "../../../../config/pageSections.js";
import { designedSection } from "../../../../config/sectionDesigns.js";
import { setBuilderMode } from "../../../../src/boards/pages/builderMode";
import {
  cleanup,
  latest,
  mount,
  pickSection,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

const asked: {
  after: string[];
  before: string[];
  note: string;
  words: { text: string }[];
}[] = [];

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
  setBuilderMode("design");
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
  // Words, links and what reads the CMS are Content mode's.
  await act(() => setBuilderMode("content"));
  await pickSection("Pick a plan");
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
  await mount(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: null,
      sections: cleanPageSections([
        { ...base, anchor: "work", heading: "Our work", id: "work" },
      ]),
      version: 1 as const,
      width: 900,
    },
    { pick: false }
  );
  await page.getByRole("combobox", { name: "New section design" }).click();
  await page.getByRole("option", { exact: true, name: "FAQ" }).click();
  await page.getByRole("button", { name: "Add page section" }).click();
  await expect
    .poll(() => latest?.sections?.[1]?.heading)
    .toBe("Written: Questions, answered");
  expect(asked[0]?.before).toEqual(["Our work"]);
});

it("writes a Stage header's opening card for the page: its title, words and button", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      {
        anchor: "menu",
        id: "menu",
        placement: "stage",
        stage: {
          frontCard: {
            sectionCtaLabel: "Start",
            sectionCtaUrl: "/start",
            sectionText: "Words under it",
            sectionTitle: "Pretext",
          },
          links: [],
        },
      },
      { ...base, anchor: "work", heading: "Our work", id: "work" },
    ]),
    version: 1 as const,
    width: 900,
  });
  await pickSection("Stage header");
  await page.getByRole("button", { name: "Write for this page" }).click();
  await expect
    .poll(
      () =>
        (
          latest?.sections?.[0]?.stage?.frontCard as
            | Record<string, unknown>
            | undefined
        )?.sectionTitle
    )
    .toBe("Written: Pretext");
  const card = latest?.sections?.[0]?.stage?.frontCard as Record<
    string,
    unknown
  >;
  expect(card.sectionText).toBe("Written: Words under it");
  expect(card.sectionCtaLabel).toBe("Written: Start");
  // The page after it goes with the request.
  expect(asked[0]?.after).toEqual(["Our work"]);
});
