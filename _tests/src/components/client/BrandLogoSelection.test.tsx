import "../../../../src/index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SWRConfig } from "swr";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type { BrandLogoSelection as Selection } from "../../../../config/brandLogoSelection";

/**
 * The client's logo selection: select, rate and comment, each saved on its
 * own. The studio's preview of the same page reads the answers and sends none.
 */

const stored = vi.hoisted(() => ({ data: null as unknown }));

vi.mock("../../../../src/services/clientBrandsApi", () => ({
  brandSharingApi: {
    logoOptions: vi.fn(() => Promise.resolve(stored.data)),
    saveLogoOptions: vi.fn(() => Promise.resolve({ ok: true })),
  },
  clientBrandsApi: {
    logoComment: vi.fn(() => Promise.resolve({ id: "c9" })),
    logoFeedback: vi.fn(() => Promise.resolve({ ok: true })),
    logoSelection: vi.fn(() => Promise.resolve(stored.data)),
  },
}));

const { BrandLogoSelection, BrandLogoSelectionAdmin } = await import(
  "../../../../src/components/client/BrandLogoSelection"
);
const { brandSharingApi, clientBrandsApi } = await import(
  "../../../../src/services/clientBrandsApi"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const option = (id: string, more: object = {}) => ({
  active: true,
  id,
  label: `Logo ${id}`,
  rating: null,
  ratingAverage: null,
  ratingCount: 0,
  selected: false,
  selectionCount: 0,
  sortOrder: 0,
  url: `https://b/${id}.svg`,
  ...more,
});

const roots: Root[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) {
    act(() => root.unmount());
  }
  document.body.replaceChildren();
  vi.clearAllMocks();
});

const draw = (data: Selection, node: React.ReactNode) => {
  stored.data = data;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() =>
    root.render(
      <SWRConfig value={{ dedupingInterval: 0, provider: () => new Map() }}>
        {node}
      </SWRConfig>
    )
  );
  return host;
};

it("saves a selection, a rating and a comment, each on its own", async () => {
  draw(
    { comments: [], options: [option("a")] },
    <BrandLogoSelection kitId="k1" own />
  );
  await page.getByRole("button", { name: "Review Logo a" }).click();
  await page.getByRole("button", { name: "Select this logo" }).click();
  await vi.waitFor(() =>
    expect(clientBrandsApi.logoFeedback).toHaveBeenCalledWith("k1", "a", {
      selected: true,
    })
  );
  await page.getByRole("button", { name: "Rate Logo a 4 out of 5" }).click();
  await vi.waitFor(() =>
    expect(clientBrandsApi.logoFeedback).toHaveBeenCalledWith("k1", "a", {
      rating: 4,
    })
  );
  const box = page.getByRole("textbox", { name: "Comment on Logo a" });
  await box.fill("  Warmer red?  ");
  await page.getByRole("button", { name: "Add comment" }).click();
  await vi.waitFor(() =>
    expect(clientBrandsApi.logoComment).toHaveBeenCalledWith(
      "k1",
      "a",
      "Warmer red?"
    )
  );
  await vi.waitFor(() =>
    expect(document.querySelector("textarea")?.value).toBe("")
  );
  expect(document.querySelector("textarea")?.maxLength).toBe(1000);
});

it("shows the studio the clients' rating and sends nothing", async () => {
  draw(
    {
      comments: [],
      options: [option("a", { ratingAverage: 3.5, ratingCount: 2 })],
    },
    <BrandLogoSelection kitId="k1" own={false} />
  );
  await page.getByRole("button", { name: "Review Logo a" }).click();
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain("3.5 of 5 · 2 ratings")
  );
  expect(document.body.textContent).toContain("Selected by0 clients");
  // Nothing to press: the studio reads the answers and gives none.
  expect(document.querySelector("textarea")).toBeNull();
  expect(
    document.querySelector('button[aria-label="Select this logo"]')
  ).toBeNull();
  expect(clientBrandsApi.logoFeedback).not.toHaveBeenCalled();
});

it("takes a rating away when it is pressed again, and counts the chosen", async () => {
  const host = draw(
    {
      comments: [],
      options: [option("a", { rating: 4, selected: true }), option("b")],
    },
    <BrandLogoSelection kitId="k1" own />
  );
  await vi.waitFor(() => expect(host.textContent).toContain("1 of 2 selected"));
  await page.getByRole("button", { name: "Review Logo a" }).click();
  expect(document.body.textContent).toContain("4 of 5");
  await page.getByRole("button", { name: "Rate Logo a 4 out of 5" }).click();
  await vi.waitFor(() =>
    expect(clientBrandsApi.logoFeedback).toHaveBeenCalledWith("k1", "a", {
      rating: null,
    })
  );
});

it("opens each logo full screen with its own comments and gallery navigation", async () => {
  draw(
    {
      comments: [
        {
          anchor: "a",
          author: "Client",
          body: "Could I see this in green?",
          createdAt: "2026-12-21T00:00:00.000Z",
          id: "c1",
          kitId: "k1",
          kitName: "Studio",
          parentId: null,
          resolved: false,
          section: "Logo selection",
        },
      ],
      options: [option("a"), option("b")],
    },
    <BrandLogoSelection kitId="k1" own />
  );
  await page.getByRole("button", { name: "Review Logo a" }).click();
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain("Could I see this in green?")
  );
  expect(
    document.querySelector(".logo-review__image")?.getAttribute("src")
  ).toBe("https://b/a.svg");
  expect(
    document
      .querySelector('[data-slot="dialog-content"]')
      ?.getAttribute("data-slot")
  ).toBe("dialog-content");
  await page.getByRole("button", { name: "Next logo" }).click();
  await vi.waitFor(() =>
    expect(
      document.querySelector(".logo-review__image")?.getAttribute("src")
    ).toBe("https://b/b.svg")
  );
  await page.getByRole("button", { name: "Close logo review" }).click();
  await vi.waitFor(() =>
    expect(document.querySelector(".logo-review")).toBeNull()
  );
});

it("says so when the studio has offered nothing yet", async () => {
  const host = draw(
    { comments: [], options: [] },
    <BrandLogoSelection kitId="k1" own />
  );
  await vi.waitFor(() =>
    expect(host.textContent).toContain("hasn’t added any logo options yet")
  );
});

it("lets the studio pick which logos to offer", async () => {
  const logos = [
    { label: "Logo a", url: "https://b/a.svg" },
    { label: "Logo b", url: "https://b/b.svg" },
  ];
  const host = draw(
    {
      comments: [],
      options: [option("a"), option("b", { active: false })],
    },
    <BrandLogoSelectionAdmin kitId="k1" logos={logos} />
  );
  const boxes = () => [
    ...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
  ];
  await vi.waitFor(() =>
    expect(boxes().map((box) => box.checked)).toEqual([true, false])
  );
  // The name is part of the label, so clicking it ticks the box.
  await page.getByText("Logo b", { exact: true }).click();
  await page.getByRole("button", { name: "Save logo options" }).click();
  await vi.waitFor(() =>
    expect(brandSharingApi.saveLogoOptions).toHaveBeenCalledWith("k1", logos)
  );
});
