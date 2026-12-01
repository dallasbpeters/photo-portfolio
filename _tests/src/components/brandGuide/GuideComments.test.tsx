import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";

const stored = vi.hoisted(() => ({
  comments: [] as {
    anchor: string;
    author: string;
    body: string;
    createdAt: string;
    id: string;
    resolved: boolean;
    section: string;
  }[],
}));

vi.mock("../../../../src/services/brandKitService", () => ({
  brandKitsApi: {
    comment: vi.fn(
      (
        _kitId: string,
        action: { anchor: string; body: string; section: string }
      ) => {
        stored.comments.push({
          ...action,
          author: "Dallas",
          createdAt: "2026-12-01T16:00:00.000Z",
          id: `c${stored.comments.length}`,
          resolved: false,
        });
        return Promise.resolve();
      }
    ),
    comments: vi.fn(() => Promise.resolve([...stored.comments])),
  },
}));

import {
  CommentsList,
  GuideCommentsProvider,
} from "../../../../src/components/brandGuide/GuideComments";
import { GuideSectionHead } from "../../../../src/components/brandGuide/GuideShell";
import { brandKitsApi } from "../../../../src/services/brandKitService";
import "../../../../src/components/brandGuide/GuideShell.css";

it("posts a comment from a section's head, tagged with the section", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <GuideCommentsProvider kitId="kit-1">
        <div className="guide-shell">
          <section className="guide-sec" id="color">
            <GuideSectionHead title="Color" />
          </section>
          <section className="guide-sec" id="comments">
            <GuideSectionHead commentable={false} title="Comments" />
            <CommentsList />
          </section>
        </div>
      </GuideCommentsProvider>
    )
  );

  await page.getByRole("button", { name: "Comment on Color" }).click();
  await page
    .getByRole("textbox", { name: "Comment on Color" })
    .fill("Warmer red?");
  await page.getByRole("button", { name: "Post comment" }).click();

  await vi.waitFor(() =>
    expect(brandKitsApi.comment).toHaveBeenCalledWith("kit-1", {
      anchor: "color",
      body: "Warmer red?",
      comment: "add",
      section: "Color",
    })
  );
  await vi.waitFor(() =>
    expect(host.querySelectorAll(".guide-comment")).toHaveLength(2)
  );
  expect(
    host.querySelector(".guide-sec__comment-toggle")?.textContent
  ).toContain("1");
  expect(host.querySelector("#comments a[href='#color']")?.textContent).toBe(
    "Color"
  );
  expect(
    host.querySelectorAll("#comments .guide-sec__comment-toggle")
  ).toHaveLength(0);
  act(() => root.unmount());
  host.remove();
});
