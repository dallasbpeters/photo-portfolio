import { act } from "react";
import { createRoot } from "react-dom/client";
import { SWRConfig } from "swr";
import { expect, it, vi } from "vitest";
import type { GuidePost } from "../../../../config/guideSocialPosts.js";
import type { BrandKit } from "../../../../src/services/brandKitService";

const { boardsApi } = await import("../../../../src/services/portfolioService");
vi.spyOn(boardsApi, "get").mockImplementation((id: string) =>
  id === "gone"
    ? Promise.reject(new Error("Not found"))
    : Promise.resolve({ id, items: [{ id: "kept", kind: "frame" }] } as never)
);

const { useLiveSocialPosts } = await import(
  "../../../../src/components/brandGuide/GuideSocialPosts"
);

const posts: GuidePost[] = [
  { boardId: "b", frameId: "kept", platform: "facebook-post" },
  { boardId: "b", frameId: "deleted", platform: "facebook-post" },
  { boardId: "gone", frameId: "kept", platform: "instagram-post" },
];
const kit = { resolvedDoc: { socialPosts: posts } } as unknown as BrandKit;

it("leaves out posts whose frame or board is gone", async () => {
  let live: GuidePost[] = [];
  function Probe() {
    live = useLiveSocialPosts(kit);
    return null;
  }
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <Probe />
      </SWRConfig>
    )
  );
  // While the boards load, every post counts.
  expect(live).toHaveLength(3);
  await vi.waitFor(() => expect(live).toHaveLength(1));
  expect(live[0]?.frameId).toBe("kept");
  expect(live[0]?.boardId).toBe("b");
  act(() => root.unmount());
  host.remove();
});
