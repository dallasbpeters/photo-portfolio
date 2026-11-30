import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { cleanGuidePosts } from "../../../../config/guideSocialPosts.js";
import { SocialPreview } from "../../../../src/boards/studio/SocialPreview";
import { SocialCopy } from "../../../../src/boards/studio/socialCopy";
import { postTitle } from "../../../../src/components/brandGuide/GuideSocialPosts";
import { headlineOf } from "../../../../src/components/brandGuide/postCopy";
import type { BoardItem } from "../../../../src/types";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const item = (over: Partial<BoardItem> & { id: string }): BoardItem =>
  ({
    body: null,
    config: null,
    fontSize: null,
    height: 100,
    kind: "text",
    width: 300,
    x: 0,
    y: 0,
    z: 1,
    ...over,
  }) as BoardItem;

const frame = item({
  height: 1000,
  id: "f",
  kind: "frame",
  width: 1000,
  z: 0,
});

it("finds the headline: the biggest text in the frame's graphic", () => {
  const items = [
    frame,
    item({ body: "Small print", fontSize: 14, id: "a", x: 100, y: 800 }),
    item({
      body: "Clinical trials,\n  made clear",
      fontSize: 72,
      id: "b",
      x: 100,
      y: 300,
    }),
    item({ body: "Away", fontSize: 200, id: "c", x: 5000, y: 5000 }),
  ];
  expect(headlineOf(frame, items)).toBe("Clinical trials, made clear");
  expect(headlineOf(undefined, items)).toBe("");
});

it("keeps a post's caption, trimmed, and leaves it off when empty", () => {
  const [kept, empty] = cleanGuidePosts([
    {
      boardId: "b1",
      caption: "  New season  ",
      frameId: "f1",
      platform: "x-post",
    },
    { boardId: "b1", caption: "   ", frameId: "f2", platform: "x-post" },
  ]);
  expect(kept?.caption).toBe("New season");
  expect(empty && "caption" in empty).toBe(false);
});

it("shows the post's words in the mock-up instead of the placeholder", () => {
  const host = document.createElement("div");
  host.style.width = "500px";
  document.body.append(host);
  act(() =>
    createRoot(host).render(
      <SocialCopy.Provider value="Clinical trials, made clear">
        <SocialPreview platform="instagram-post">
          <div />
        </SocialPreview>
      </SocialCopy.Provider>
    )
  );
  expect(host.textContent).toContain("Clinical trials, made clear");
  expect(host.textContent).not.toContain("Your caption goes here");
});

it("names a post once, not its platform twice", () => {
  expect(
    postTitle(
      "LinkedIn · Profile banner",
      "LinkedIn · Profile banner · 1584×396"
    )
  ).toBe("LinkedIn · Profile banner · 1584×396");
  expect(postTitle("X · Post", "Launch")).toBe("X · Post · Launch");
  expect(postTitle("X · Post", null)).toBe("X · Post");
});
