import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { SWRConfig } from "swr";
import { beforeEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type { BoardItem } from "../../../../src/types";

vi.mock("../../../../src/boards/io/frameRender", () => ({
  renderFrameAt: vi.fn(() =>
    Promise.resolve(new Blob(["x"], { type: "image/png" }))
  ),
}));
vi.mock("../../../../src/services/socialPostService", () => ({
  kitSocialApi: { posts: vi.fn() },
}));

const { kitSocialApi } = await import(
  "../../../../src/services/socialPostService"
);
const { MissingFrame } = await import(
  "../../../../src/components/socialPosts/MissingFrame"
);

const frame = (id: string, body: string) =>
  ({ body, id, kind: "frame", width: 1080 }) as BoardItem;

const sent = (more: object) => ({
  boardId: "b1",
  createdAt: "2026-12-01T10:00:00.000Z",
  frameId: "lost",
  imageUrl: "https://files.example/sent.png",
  ...more,
});

beforeEach(() => {
  vi.mocked(kitSocialApi.posts).mockResolvedValue([]);
});

const draw = (
  items: BoardItem[],
  onReconnect = vi.fn(() => Promise.resolve()),
  canOpenBoard = true
) => {
  document.body.replaceChildren();
  const host = document.createElement("div");
  document.body.append(host);
  act(() =>
    createRoot(host).render(
      <MemoryRouter>
        <SWRConfig value={{ dedupingInterval: 0, provider: () => new Map() }}>
          <MissingFrame
            boardId="b1"
            boardTitle="Launch posts"
            canOpenBoard={canOpenBoard}
            items={items}
            kitId="k1"
            lostFrameId="lost"
            onReconnect={onReconnect}
            taken={["used"]}
          />
        </SWRConfig>
      </MemoryRouter>
    )
  );
  return { host, onReconnect };
};

it("names the board, shows each frame as a picture, and reconnects to the one picked", async () => {
  const { host, onReconnect } = draw([
    frame("f2", "Reel two"),
    frame("used", "Taken already"),
  ]);
  expect(host.textContent).toContain("deleted from the board Launch posts");
  expect(host.querySelector("a")?.getAttribute("href")).toBe(
    "/admin/boards/b1"
  );
  expect(host.textContent).not.toContain("Taken already");
  await vi.waitFor(() =>
    expect(host.querySelector(".social-row__frame img")).not.toBeNull()
  );
  await page.getByRole("button", { name: "Reel two" }).click();
  await page.getByRole("button", { name: "Use this frame" }).click();
  await vi.waitFor(() => expect(onReconnect).toHaveBeenCalledWith("f2"));
});

it("shows the picture the post last sent", async () => {
  vi.mocked(kitSocialApi.posts).mockResolvedValue([
    sent({}),
    sent({ frameId: "other", imageUrl: "https://files.example/other.png" }),
    sent({ imageUrl: "" }),
  ] as never);
  const { host } = draw([frame("f2", "Reel two")]);
  await vi.waitFor(() =>
    expect(
      host.querySelector(".social-row__lost img")?.getAttribute("src")
    ).toBe("https://files.example/sent.png")
  );
});

it("says no picture was kept when the post was never sent", async () => {
  const { host } = draw([frame("f2", "Reel two")]);
  await vi.waitFor(() => expect(host.textContent).toContain("was never sent"));
});

it("says so when the board has no frame left, and gives a client no link", () => {
  const { host } = draw([], undefined, false);
  expect(host.textContent).toContain("no other frame to use");
  expect(host.querySelector("a")).toBeNull();
  expect(host.querySelector("button")).toBeNull();
});
