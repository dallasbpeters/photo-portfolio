import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type { CmsContent } from "../../../../config/cmsBinding.js";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import {
  PREVIEW_CHANNEL,
  PREVIEW_PATH,
} from "../../../../src/boards/pages/PageBrowserPreview";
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
  for (const frame of document.querySelectorAll("iframe[data-preview]")) {
    frame.remove();
  }
});

/** A collection's page opens in the browser with an item's words in it. */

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

const openLink = async () => {
  await page.viewport(1440, 900);
  vi.spyOn(siteCmsApi, "load").mockResolvedValue(content);
  await mount(design, { boardId: "board" });
  await expect.poll(() => vi.mocked(siteCmsApi.load).mock.calls.length).toBe(1);
  return page.getByRole("link", { name: "Open in browser" }).element();
};

it("is a plain new-tab link to a page on the site, never a blob", async () => {
  const opened = vi.spyOn(window, "open");
  const link = await openLink();
  const href = link.getAttribute("href") ?? "";
  expect(href.startsWith(`${PREVIEW_PATH}#`)).toBe(true);
  expect(link.getAttribute("target")).toBe("_blank");
  (link as HTMLElement).click();
  expect(opened).not.toHaveBeenCalled();
});

it("answers the tab with the page, filled with its first published item", async () => {
  const link = await openLink();
  const [, id] = (link.getAttribute("href") ?? "").split("#");
  const tab = new BroadcastChannel(PREVIEW_CHANNEL);
  const answer = new Promise<{ html: string; type: string }>((resolve) => {
    tab.onmessage = (event) => {
      if (event.data.id === id && event.data.type !== "ask") {
        resolve(event.data);
      }
    };
  });
  tab.postMessage({ id, type: "ask" });
  const { html, type } = await answer;
  tab.close();
  expect(type).toBe("page");
  expect(html).toContain("First post");
  expect(html).not.toContain("Not out yet");
});

it("the preview page shows what the builder sends", async () => {
  const link = await openLink();
  const frame = document.createElement("iframe");
  frame.dataset.preview = "";
  frame.src = link.getAttribute("href") ?? "";
  document.body.append(frame);
  await expect
    .poll(() => frame.contentDocument?.body?.textContent ?? "", {
      timeout: 5000,
    })
    .toContain("First post");
});
