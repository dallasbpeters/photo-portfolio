import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../../config/pageDesign.js";
import { cleanRoute } from "../../../../../config/pageRoute.js";
import {
  cleanup,
  mount,
} from "../../../../../src/boards/pages/pageCanvasTestHarness";
import { sanityPageApi } from "../../../../../src/services/sanityPageService";

/** A site page reads and writes Sanity only when switched on for it. */

let mounted = false;
afterEach(async () => {
  if (mounted) {
    await cleanup();
    mounted = false;
  }
  vi.restoreAllMocks();
});

const spyLoad = () =>
  vi
    .spyOn(sanityPageApi, "load")
    .mockResolvedValue({ configured: false } as Awaited<
      ReturnType<typeof sanityPageApi.load>
    >);

const words = { ...createConceptElement("text"), text: "Hello" };
const design = (sanity: boolean): PageDesign => ({
  boxes: { [words.id]: { height: 80, width: 300, x: 40, y: 40 } },
  concept: { ...createConcept(), elements: [words] },
  height: 600,
  kitId: null,
  route: {
    description: "",
    home: true,
    slug: "home",
    title: "Home",
    ...(sanity ? { sanity: true } : {}),
  },
  version: 1,
  width: 1000,
});

it("keeps the Sanity switch on a page's route", () => {
  expect(
    cleanRoute({ home: false, sanity: true, slug: "a", title: "A" })?.sanity
  ).toBe(true);
  expect(
    cleanRoute({ home: false, sanity: "yes", slug: "a", title: "A" })
  ).not.toHaveProperty("sanity");
});

it("never asks Sanity for a page that is not switched on", async () => {
  const load = spyLoad();
  await page.viewport(1200, 800);
  await mount(design(false), { boardId: "board" });
  mounted = true;
  await new Promise((done) => setTimeout(done, 150));
  expect(load).not.toHaveBeenCalled();
});

it("reads Sanity for a page switched on for it", async () => {
  const load = spyLoad();
  await page.viewport(1200, 800);
  await mount(design(true), { boardId: "board" });
  mounted = true;
  await expect.poll(() => load.mock.calls.length).toBeGreaterThan(0);
});
