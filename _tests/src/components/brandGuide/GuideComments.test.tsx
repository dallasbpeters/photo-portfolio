import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";

vi.mock("../../../../src/services/brandKitService", () => ({
  brandKitsApi: { comment: vi.fn(() => Promise.resolve()) },
}));

import { GuideCommentsProvider } from "../../../../src/components/brandGuide/GuideComments";
import { GuideSectionHead } from "../../../../src/components/brandGuide/GuideShell";
import { brandKitsApi } from "../../../../src/services/brandKitService";

it("sends a section's comment privately, without showing comments on the guide", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <GuideCommentsProvider kitId="kit-1">
        <section className="guide-sec" id="color">
          <GuideSectionHead title="Color" />
        </section>
      </GuideCommentsProvider>
    )
  );

  await page.getByRole("button", { name: "Comment on Color" }).click();
  await page
    .getByRole("textbox", { name: "Comment on Color" })
    .fill("Warmer red?");
  await page.getByRole("button", { name: "Send comment" }).click();

  await vi.waitFor(() =>
    expect(brandKitsApi.comment).toHaveBeenCalledWith("kit-1", {
      anchor: "color",
      body: "Warmer red?",
      comment: "add",
      section: "Color",
    })
  );
  // The form closes and nothing of the comment stays on the page.
  await vi.waitFor(() => expect(host.querySelector("textarea")).toBeNull());
  expect(host.textContent).not.toContain("Warmer red?");
  act(() => root.unmount());
  host.remove();
});
