import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type { GuidePost } from "../../../../../config/guideSocialPosts.js";
import type { BoardItem } from "../../../../../src/types";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("../../../../../src/services/portfolioService", async (actual) => ({
  ...(await actual<object>()),
  modelsApi: {
    listEnabled: () =>
      Promise.resolve([
        {
          id: "fal-ai/kling-video/v3/pro/image-to-video",
          label: "Kling",
          output: "video",
        },
        { id: "fal-ai/flux", label: "Flux", output: "image" },
      ]),
  },
  portfolioService: { uploadImageFile: vi.fn() },
}));

const { PostShots } = await import(
  "../../../../../src/components/socialPosts/shots/PostShots"
);

/** A video post's shots, added and removed on the Social posts page. */

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

const POST: GuidePost = {
  boardId: "b1",
  frameId: "f1",
  platform: "tiktok-post",
};
const ITEMS = [
  { body: "Hook", height: 1920, id: "f1", kind: "frame", width: 1080 },
] as unknown as BoardItem[];

const mount = (
  post: GuidePost,
  onChange: (next: GuidePost) => Promise<void>
) => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <PostShots
        brandDoc={null}
        items={ITEMS}
        onChange={onChange}
        post={post}
      />
    )
  );
};

const button = (name: string) =>
  [...(host?.querySelectorAll("button") ?? [])].find((b) =>
    (b.getAttribute("aria-label") ?? b.textContent ?? "").includes(name)
  );

it("adds a shot starting from the post's own frame", async () => {
  const onChange = vi.fn(() => Promise.resolve());
  mount(POST, onChange);
  expect(host?.textContent).toContain("Add a shot and a video model");
  await act(async () => button("Add a shot")?.click());
  const [next] = onChange.mock.calls[0] as unknown as [GuidePost];
  expect(next.shots).toHaveLength(1);
  expect(next.shots?.[0]?.frameId).toBe("f1");
});

it("removes a shot", async () => {
  const onChange = vi.fn(() => Promise.resolve());
  const shot = {
    duration: "5" as const,
    frameId: "f1",
    id: "s1",
    model: "auto",
    prompt: "drift",
  };
  mount({ ...POST, shots: [shot] }, onChange);
  expect(host?.textContent).toContain("Shot 1");
  await act(async () => button("Remove shot 1")?.click());
  expect((onChange.mock.calls[0] as unknown as [GuidePost])[0].shots).toEqual(
    []
  );
});
