import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { CopyLinkButton } from "../../../../src/components/brandGuide/GuideAdmin";

/** The guide's bar copies the guide's public address, the one to send. */

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

it("copies the public guide's address", async () => {
  const copied = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  const host = document.createElement("div");
  document.body.append(host);
  await act(() =>
    createRoot(host).render(
      <CopyLinkButton isPublic slugOrId="unruly-authors" />
    )
  );
  await page.getByRole("button", { name: "Copy link" }).click();
  expect(copied).toHaveBeenCalledWith(
    `${window.location.origin}/brand/unruly-authors`
  );
});
