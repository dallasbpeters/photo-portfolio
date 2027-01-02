// The page's own styles: the window scrolls to the networks below its edge.
import "../../../../index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { addCover } from "../../../../boards/studio/covers/madeCovers";
import { EMPTY_KIT } from "../../../../config/brandKit";
import type { GuidePost } from "../../../../config/guideSocialPosts";
import {
  type BrandKit,
  brandKitsApi,
} from "../../../../services/brandKitService";
import { boardsApi } from "../../../../services/portfolioService";
import type { Board } from "../../../../types";
import { MemoryRouter } from "../../../support/nextRouter";

/** From a cover to drafts on a brand's Social posts page, by hand. */

const KIT = {
  doc: EMPTY_KIT,
  id: "k1",
  name: "Acme",
  resolvedDoc: EMPTY_KIT,
} as unknown as BrandKit;
vi.mock("../../../../hooks/useBrandKits", () => ({
  useBrandKits: () => ({
    error: undefined,
    isLoading: false,
    kits: [KIT],
    refresh: vi.fn(),
  }),
}));

const { ActiveBrandProvider } = await import(
  "../../../../boards/brand/ActiveBrand"
);
const { CoverMaker } = await import(
  "../../../../boards/studio/covers/CoverMaker"
);

// Real presses, which move the focus as a person's do, land out of act.
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = false;

const PICTURE =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const BOARD = {
  id: "b1",
  items: [],
  title: "Acme covers, posts",
  updatedAt: "2027-01-01T00:00:00.000Z",
  wires: [],
} as unknown as Board;

const COVER = /^Open: A door/;
const OUTPUT = /^Output/;
const POSTER = /^Output: .*24 × 36 in/;
const SHARP = /sharp at any size/;
const SOFT = /will look soft/;

let root: Root | null = null;

const show = () => {
  const host = document.createElement("div");
  document.body.append(host);
  const made = createRoot(host);
  root = made;
  act(() =>
    made.render(
      <MemoryRouter>
        <ActiveBrandProvider boardId="covers">
          <CoverMaker keepLabel="Save" onKeep={vi.fn()} patterns />
        </ActiveBrandProvider>
      </MemoryRouter>
    )
  );
};

const button = (name: RegExp | string) => page.getByRole("button", { name });

beforeEach(async () => {
  localStorage.clear();
  localStorage.setItem("board-brand:covers", "k1");
  await page.viewport(1280, 800);
});

afterEach(() => {
  act(() => root?.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

it("finds a size by what it is called, and says a poster would print soft", async () => {
  show();
  await userEvent.click(button(OUTPUT));
  // "Print" alone: a model's note speaks of prints too.
  await userEvent.click(
    page.getByRole("button", { exact: true, name: "Print" })
  );
  await expect.element(page.getByText("Scientific posters")).toBeVisible();
  await userEvent.fill(page.getByLabelText("Find a size"), "24x36");
  await userEvent.click(button("24 × 36 in"));
  await expect.element(page.getByText(SOFT)).toBeVisible();
  await userEvent.click(button(SHARP));
  await expect.element(page.getByText(SOFT)).not.toBeInTheDocument();
  await expect.element(button(POSTER)).toBeVisible();
});

it("sends a cover as drafts, and posts nothing", async () => {
  addCover({
    asked: "A door",
    height: 1080,
    model: "gpt",
    prompt: "",
    scene: "A door",
    size: "ig-square",
    url: PICTURE,
    width: 1080,
  });
  vi.spyOn(boardsApi, "list").mockResolvedValue([]);
  vi.spyOn(boardsApi, "create").mockResolvedValue(BOARD);
  vi.spyOn(boardsApi, "update").mockResolvedValue(BOARD);
  vi.spyOn(brandKitsApi, "get").mockResolvedValue(KIT);
  const saved = vi.spyOn(brandKitsApi, "save").mockResolvedValue(KIT);

  show();
  await userEvent.click(button(COVER));
  await userEvent.click(button("Send to Social posts"));
  // The network it was made for is already picked.
  await expect.element(button("Send 1 draft")).toBeEnabled();
  await userEvent.click(button("LinkedIn · Post"));
  await userEvent.click(button("Send 2 drafts"));

  await vi.waitFor(() => expect(saved).toHaveBeenCalledOnce());
  const posts: GuidePost[] = saved.mock.lastCall?.[1].socialPosts ?? [];
  expect(posts.map(({ draft, platform }) => [platform, draft])).toEqual([
    ["instagram-post", true],
    ["linkedin-post", true],
  ]);
});
