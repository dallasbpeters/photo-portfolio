import "../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { EMPTY_KIT } from "../../../config/brandKit.js";
import type { GuidePost } from "../../../config/guideSocialPosts.js";
import { BLANK_ITEM } from "../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../src/types";

/**
 * The Social posts manager, with the kit and the board stood in: nothing
 * here reaches a real database.
 */

const frame = {
  ...BLANK_ITEM,
  body: "Launch",
  height: 1080,
  id: "f1",
  kind: "frame",
  width: 1080,
  x: 0,
  y: 0,
  z: 0,
} as BoardItem;
const words = {
  ...BLANK_ITEM,
  body: "Weeks of synthesis, now hours.",
  fontSize: 60,
  height: 200,
  id: "t1",
  kind: "text",
  width: 800,
  x: 100,
  y: 100,
  z: 1,
} as BoardItem;

const state = vi.hoisted(() => ({
  boardSaves: [] as { baseUpdatedAt?: string | null; items?: BoardItem[] }[],
  posts: [] as GuidePost[],
  saves: [] as GuidePost[][],
}));

vi.mock("../../../src/services/portfolioService", async (original) => ({
  ...(await original<object>()),
  authStorage: { getToken: () => "token", getUser: () => null },
  boardsApi: {
    get: () =>
      Promise.resolve({
        id: "b1",
        items: [frame, words],
        title: "Campaign",
        updatedAt: "2026-11-28T10:00:00Z",
      }),
    list: () => Promise.resolve([{ id: "b1", title: "Campaign" }]),
    update: (_id: string, input: (typeof state.boardSaves)[number]) => {
      state.boardSaves.push(input);
      return Promise.resolve({ id: "b1", items: input.items });
    },
  },
}));

vi.mock("../../../src/services/brandKitService", () => {
  const kit = () => ({
    doc: { ...EMPTY_KIT, socialPosts: state.posts },
    id: "k1",
    name: "viaskai",
    resolvedDoc: { ...EMPTY_KIT, socialPosts: state.posts },
  });
  return {
    brandKitsApi: {
      get: () => Promise.resolve(kit()),
      // The page looks a short /brand/<slug> link up in the list.
      list: () => Promise.resolve([kit()]),
      save: (_id: string, doc: { socialPosts: GuidePost[] }) => {
        state.posts = doc.socialPosts;
        state.saves.push(doc.socialPosts);
        return Promise.resolve(kit());
      },
    },
  };
});

const { SocialPostsPage } = await import("../../../src/pages/SocialPostsPage");

let host: HTMLDivElement | null = null;
afterEach(() => {
  host?.remove();
});

const mount = async () => {
  host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <MemoryRouter initialEntries={["/admin/brand-kits/k1/social"]}>
        <Routes>
          <Route
            element={<SocialPostsPage />}
            path="/admin/brand-kits/:kitId/social"
          />
          <Route element={<SocialPostsPage />} path="/brand/:kitId/social" />
        </Routes>
      </MemoryRouter>
    )
  );
  await vi.waitFor(() =>
    expect(host?.querySelector(".social-page__title")).not.toBeNull()
  );
  return host as HTMLDivElement;
};

const button = (el: HTMLElement, text: string) =>
  [...el.querySelectorAll("button")].find((b) =>
    b.textContent?.trim().startsWith(text)
  ) as HTMLButtonElement;

it("lists each post with its preview, and saves a caption and the words on it", async () => {
  state.posts = [
    { boardId: "b1", frameId: "f1", platform: "instagram-post" },
    { boardId: "b1", frameId: "f1", platform: "x-post" },
  ];
  state.saves = [];
  state.boardSaves = [];
  const el = await mount();
  await vi.waitFor(() =>
    expect(el.querySelectorAll(".social-row")).toHaveLength(2)
  );
  expect(el.querySelector(".social-page__count")?.textContent).toBe("2 posts");

  const [first] = el.querySelectorAll<HTMLElement>(".social-row");
  if (!first) {
    throw new Error("no row");
  }
  // The words on the picture, from the frame's text layer.
  const line = await vi.waitFor(() => {
    const found = first.querySelector<HTMLTextAreaElement>(
      'textarea[aria-label^="Words on the picture"]'
    );
    if (!found) {
      throw new Error("no words yet");
    }
    return found;
  });
  expect(line.value).toBe("Weeks of synthesis, now hours.");

  const caption = first.querySelector<HTMLTextAreaElement>(
    'textarea[placeholder^="The words"]'
  ) as HTMLTextAreaElement;
  await userEvent.fill(caption, "Out today.");
  await userEvent.fill(line, "Days, not weeks.");
  await userEvent.click(button(first, "Save"));

  await vi.waitFor(() => expect(state.saves.length).toBe(1));
  expect(state.saves[0]?.[0]).toEqual({
    boardId: "b1",
    caption: "Out today.",
    frameId: "f1",
    platform: "instagram-post",
  });
  expect(state.boardSaves).toHaveLength(1);
  expect(state.boardSaves[0]?.baseUpdatedAt).toBe("2026-11-28T10:00:00Z");
  const saved = state.boardSaves[0]?.items ?? [];
  expect(saved.find((i) => i.id === "t1")?.body).toBe("Days, not weeks.");
  // Every item sent back: a board save drops whatever is left out.
  expect(saved.map((i) => i.id)).toEqual(["f1", "t1"]);
});

it("narrows the list by a search, and removes a post once confirmed", async () => {
  state.posts = [
    { boardId: "b1", frameId: "f1", platform: "instagram-post" },
    { boardId: "b1", frameId: "f1", platform: "x-post" },
  ];
  state.saves = [];
  const el = await mount();
  await vi.waitFor(() =>
    expect(el.querySelectorAll(".social-row")).toHaveLength(2)
  );

  await userEvent.fill(
    el.querySelector('input[aria-label="Search posts"]') as HTMLInputElement,
    "instagram"
  );
  expect(el.querySelectorAll(".social-row")).toHaveLength(1);
  await userEvent.clear(
    el.querySelector('input[aria-label="Search posts"]') as HTMLInputElement
  );

  const rows = el.querySelectorAll<HTMLElement>(".social-row");
  await userEvent.click(
    rows[1]?.querySelector('[aria-label^="Remove"]') as HTMLElement
  );
  // The confirm dialog: Remove.
  const confirm = await vi.waitFor(() => {
    const found = [...document.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Remove"
    );
    if (!found) {
      throw new Error("no dialog");
    }
    return found;
  });
  await userEvent.click(confirm);
  await vi.waitFor(() =>
    expect(state.posts.map((p) => p.platform)).toEqual(["instagram-post"])
  );
});
