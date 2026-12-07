import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { KitSiteSync } from "../../../../src/components/admin/KitSiteSync";

/** A kit with an app of its own says whether the app shows it as saved. */

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

const show = async (kitName: string, css: (url: string) => string) => {
  const asked: string[] = [];
  vi.spyOn(window, "fetch").mockImplementation((input) => {
    const url = String(input);
    asked.push(url);
    return Promise.resolve(new Response(css(url), { status: 200 }));
  });
  const host = document.createElement("div");
  document.body.append(host);
  await act(() =>
    createRoot(host).render(<KitSiteSync kitName={kitName} saveState="saved" />)
  );
  return asked;
};

it("checks Unruly Authors against its own app", async () => {
  const asked = await show(
    "Unruly Authors",
    () => ".button-primary { --a: 1; }"
  );
  await expect.element(page.getByText("Up to date")).toBeInTheDocument();
  expect(
    asked.every((url) =>
      url.startsWith("https://unruly-authors.vercel.app/api/brand-kit")
    )
  ).toBe(true);
  await expect
    .element(page.getByRole("link", { name: "Open the app" }))
    .toHaveAttribute("href", "https://unruly-authors.vercel.app");
});

it("lists what the app hasn't picked up yet, and still checks Pretext", async () => {
  await show("Pretex[t]", (url) =>
    url.includes("v=check")
      ? ".button { --button-color: red; }"
      : ".button { --button-color: blue; }"
  );
  await expect
    .element(page.getByText("1 change not on the demo yet"))
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Sync to the demo" }))
    .toBeInTheDocument();
});

it("shows nothing for a kit without an app", async () => {
  await show("Viaskai", () => "");
  expect(document.body.textContent).toBe("");
});
