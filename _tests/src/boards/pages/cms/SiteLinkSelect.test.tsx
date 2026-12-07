import "../../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { page } from "vitest/browser";
import { BoardPagesProvider } from "../../../../../src/boards/pages/BoardPages";
import { SiteLinkSelect } from "../../../../../src/boards/pages/cms/SiteLinkSelect";
import type { BoardItem } from "../../../../../src/types";

/** Link pickers list the pages on the board, by their titles. */

const frame = (id: string, title: string, slug: string, home = false) =>
  ({
    body: title,
    config: {
      pageDesign: {
        boxes: {},
        concept: { elements: [] },
        height: 600,
        kitId: null,
        route: { description: "", home, slug, title },
        version: 1,
        width: 1200,
      },
    },
    id,
    kind: "frame",
  }) as unknown as BoardItem;

afterEach(() => document.body.replaceChildren());

it("lists the board's pages and picks one as page:<slug>", async () => {
  const picked: (string | null)[] = [];
  const host = document.createElement("div");
  document.body.append(host);
  const items = [
    frame("a", "The Desk", "desk", true),
    frame("b", "The Wire", "wire"),
    // A second frame with the same slug is listed once.
    frame("c", "The Wire copy", "wire"),
    { body: "note", config: null, id: "n", kind: "note" } as BoardItem,
  ];
  await act(() =>
    createRoot(host).render(
      <BoardPagesProvider items={items}>
        <SiteLinkSelect onChange={(href) => picked.push(href)} value="" />
      </BoardPagesProvider>
    )
  );
  await page.getByRole("combobox", { name: "Or a page or CMS item" }).click();
  await expect
    .element(page.getByRole("option", { name: "Page: The Desk (home)" }))
    .toBeInTheDocument();
  expect(page.getByRole("option").elements()).toHaveLength(3);
  await page.getByRole("option", { name: "Page: The Wire" }).click();
  expect(picked).toEqual(["page:wire"]);
});
