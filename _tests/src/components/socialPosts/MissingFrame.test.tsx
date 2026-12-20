import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { MissingFrame } from "../../../../src/components/socialPosts/MissingFrame";
import type { BoardItem } from "../../../../src/types";

const frame = (id: string, body: string) =>
  ({ body, id, kind: "frame" }) as BoardItem;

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
        <MissingFrame
          boardId="b1"
          boardTitle="Launch posts"
          canOpenBoard={canOpenBoard}
          items={items}
          onReconnect={onReconnect}
          taken={["used"]}
        />
      </MemoryRouter>
    )
  );
  return { host, onReconnect };
};

it("names the board, links to it, and puts the post on the frame picked", async () => {
  const { host, onReconnect } = draw([
    frame("f2", "Reel two"),
    frame("used", "Taken already"),
  ]);
  expect(host.textContent).toContain("deleted from the board Launch posts");
  expect(host.querySelector("a")?.getAttribute("href")).toBe(
    "/admin/boards/b1"
  );
  await page.getByRole("combobox", { name: "Frame to use" }).click();
  await expect
    .element(page.getByRole("option", { name: "Taken already" }))
    .not.toBeInTheDocument();
  await page.getByRole("option", { name: "Reel two" }).click();
  await page.getByRole("button", { name: "Use this frame" }).click();
  await vi.waitFor(() => expect(onReconnect).toHaveBeenCalledWith("f2"));
});

it("says so when the board has no frame left, and gives a client no link", () => {
  const { host } = draw([], undefined, false);
  expect(host.textContent).toContain("no other frame to use");
  expect(host.querySelector("a")).toBeNull();
  expect(host.querySelector("button")).toBeNull();
});
