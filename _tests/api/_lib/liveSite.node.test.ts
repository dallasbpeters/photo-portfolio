import { expect, it } from "vitest";
import { findLivePage } from "../../../api/_lib/liveSite.js";

const frame = (
  id: string,
  route: Record<string, unknown> | null
): { board_id: string; config: Record<string, unknown>; id: string } => ({
  board_id: "board",
  config: {
    pageDesign: {
      boxes: {},
      concept: { elements: [] },
      height: 600,
      kitId: null,
      ...(route ? { route } : {}),
      version: 1,
      width: 900,
    },
  },
  id,
});

const rows = [
  frame("home", { home: true, live: true, site: "viaskai", slug: "viaskai" }),
  frame("terms", { home: false, live: true, site: "viaskai", slug: "terms" }),
  frame("draft", { home: false, slug: "draft" }),
  frame("canvas", null),
];
const sql = (async () => rows) as unknown as Parameters<typeof findLivePage>[0];

it("serves only pages switched on, the home page at the site's root", async () => {
  expect((await findLivePage(sql, "viaskai", ""))?.frameId).toBe("home");
  expect((await findLivePage(sql, "viaskai", "terms"))?.frameId).toBe("terms");
  expect((await findLivePage(sql, "viaskai", "viaskai"))?.frameId).toBe("home");
  // Private: a website page not switched on, and a frame that isn't a page.
  expect(await findLivePage(sql, "viaskai", "draft")).toBeNull();
  expect(await findLivePage(sql, "viaskai", "canvas")).toBeNull();
  // A malformed address is refused before any query.
  expect(await findLivePage(sql, "Bad Site", "")).toBeNull();
  const found = await findLivePage(sql, "viaskai", "terms");
  expect(found?.routes).toEqual([
    { home: true, slug: "viaskai" },
    { home: false, slug: "terms" },
  ]);
});
