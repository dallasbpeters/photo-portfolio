import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type { CmsContent } from "../../../../config/cmsBinding.js";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import {
  cleanup,
  kit,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";
import { siteCmsApi } from "../../../../src/services/siteCmsService";

vi.mock("../../../../src/boards/brand/ActiveBrand", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({ kit, kits: [kit] }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** A collection's page opens in the browser with an item's words in it. */

const BLOB_URL = /^blob:/;
const posts = "00000000-0000-4000-8000-000000000001";
const content: CmsContent = {
  collections: [{ fields: [], id: posts, name: "Posts", slug: "posts" }],
  items: [
    {
      collectionId: posts,
      id: "00000000-0000-4000-8000-000000000002",
      slug: "draft",
      sortOrder: 0,
      status: "draft",
      title: "Not out yet",
      values: {},
    },
    {
      collectionId: posts,
      id: "00000000-0000-4000-8000-000000000003",
      slug: "first-post",
      sortOrder: 1,
      status: "published",
      title: "First post",
      values: {},
    },
  ],
};
const headline = { ...createConceptElement("text"), text: "Post title" };
const design: PageDesign = {
  boxes: { [headline.id]: { height: 100, width: 300, x: 40, y: 40 } },
  cms: {
    bindings: { [headline.id]: { field: "title", to: "text" } },
    lists: {},
    pageOf: posts,
  },
  concept: { ...createConcept(), elements: [headline] },
  height: 600,
  kitId: kit.id,
  route: { description: "", home: false, slug: "posts", title: "Posts" },
  version: 1,
  width: 1000,
};

it("fills a collection page with its first published item", async () => {
  await page.viewport(1440, 900);
  vi.spyOn(siteCmsApi, "load").mockResolvedValue(content);
  const tab = {
    close: vi.fn(),
    document: { title: "" },
    location: { href: "" },
  };
  vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
  await mount(design, { boardId: "board" });
  await expect.poll(() => vi.mocked(siteCmsApi.load).mock.calls.length).toBe(1);
  // Clicked before it is drawn: the tab is opened by script.
  (
    page.getByRole("link", { name: "Open in browser" }).element() as HTMLElement
  ).click();
  await expect.poll(() => tab.location.href).toMatch(BLOB_URL);
  const html = await (await fetch(tab.location.href)).text();
  expect(html).toContain("First post");
  expect(html).not.toContain("Not out yet");
});

it("is a real link to the drawn page once the pointer reaches it", async () => {
  await page.viewport(1440, 900);
  vi.spyOn(siteCmsApi, "load").mockResolvedValue(content);
  const opened = vi.spyOn(window, "open");
  await mount(design, { boardId: "board" });
  await expect.poll(() => vi.mocked(siteCmsApi.load).mock.calls.length).toBe(1);
  const link = page.getByRole("link", { name: "Open in browser" }).element();
  link.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
  await expect.poll(() => link.getAttribute("href")).toMatch(BLOB_URL);
  // A link with a new-tab target, which no pop-up blocker stops.
  expect(link.getAttribute("target")).toBe("_blank");
  const html = await (await fetch(link.getAttribute("href") ?? "")).text();
  expect(html).toContain("First post");
  expect(opened).not.toHaveBeenCalled();
});
