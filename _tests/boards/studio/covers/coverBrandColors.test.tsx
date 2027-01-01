import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { EMPTY_KIT } from "../../../../config/brandKit";
import type { BrandKit } from "../../../../services/brandKitService";

const color = (name: string, value: string) => ({
  id: name.toLowerCase(),
  name,
  role: "",
  value,
});

const kitOf = (id: string, name: string, palette: [string, string][]) =>
  ({
    id,
    name,
    resolvedDoc: {
      ...EMPTY_KIT,
      palette: palette.map(([label, value]) => color(label, value)),
    },
  }) as unknown as BrandKit;

const KITS = [
  kitOf("k1", "Acme", [
    ["Blue", "#0b41e0"],
    ["Mint", "#00ab8c"],
    ["Yellow", "#e3c51f"],
    ["Night", "#2c312b"],
    ["Coral", "#ff7a59"],
  ]),
  kitOf("k2", "Borealis", [
    ["Violet", "#6a2be2"],
    ["Teal", "#137c8b"],
    ["Orange", "#f08a24"],
    ["Plum", "#2a1230"],
  ]),
];
vi.mock("../../../../hooks/useBrandKits", () => ({
  useBrandKits: () => ({
    error: undefined,
    isLoading: false,
    kits: KITS,
    refresh: vi.fn(),
  }),
}));

const { ActiveBrandProvider } = await import(
  "../../../../boards/brand/ActiveBrand"
);
const { CoverMaker } = await import(
  "../../../../boards/studio/covers/CoverMaker"
);

// Real presses, which move the focus as a person's do, land out of act.
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = false;

let root: Root | null = null;

const show = () => {
  const host = document.createElement("div");
  document.body.append(host);
  const made = createRoot(host);
  root = made;
  act(() =>
    made.render(
      <ActiveBrandProvider boardId="covers">
        <CoverMaker keepLabel="Save" onKeep={vi.fn()} patterns />
      </ActiveBrandProvider>
    )
  );
};

beforeEach(async () => {
  localStorage.clear();
  localStorage.setItem("board-brand:covers", "k1");
  await page.viewport(1280, 800);
});

afterEach(() => {
  act(() => root?.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

const button = (name: string) =>
  page.getByRole("button", { exact: true, name });

/** The four colors on the Look pill, as the page shows them. */
const shown = () =>
  [...document.querySelectorAll<HTMLElement>(".pill-stack span")].map(
    (dot) => dot.style.background
  );

const ACME = ["rgb(11, 65, 224)", "rgb(0, 171, 140)", "rgb(227, 197, 31)"];
const CORAL = "rgb(255, 122, 89)";

const switchTo = async (name: string) => {
  await userEvent.click(page.getByRole("combobox", { name: "Brand" }));
  await userEvent.click(page.getByRole("option", { name }));
};

const pickCoral = async (part: string) => {
  await userEvent.click(button(part));
  await userEvent.click(button("Coral"));
  await userEvent.keyboard("{Escape}");
  await expect
    .poll(() => document.querySelector(".color-well__picker"))
    .toBeNull();
};

it("shows another brand's colors, whatever was picked in this one", async () => {
  show();
  expect(shown().slice(0, 3)).toEqual(ACME);
  await userEvent.click(button("Look: Acme"));
  await pickCoral("Second color");
  expect(shown()[1]).toBe(CORAL);

  await switchTo("Borealis");
  await expect.poll(shown).not.toContain(CORAL);
  expect(shown()).toContain("rgb(42, 18, 48)");
  for (const acme of ACME) {
    expect(shown()).not.toContain(acme);
  }

  // Back in the first, what was picked there.
  await switchTo("Acme");
  await expect.poll(() => shown()[1]).toBe(CORAL);
  expect(shown()[0]).toBe(ACME[0]);
});

it("does the same for patterns, and remembers each brand's picks", async () => {
  localStorage.setItem(
    "studio:cover-bar",
    JSON.stringify({ kind: "pattern", references: [] })
  );
  show();
  await userEvent.click(button("Look: Acme"));
  await pickCoral("Main");
  expect(shown()).toContain(CORAL);
  await switchTo("Borealis");
  await expect.poll(shown).not.toContain(CORAL);

  act(() => root?.unmount());
  show();
  await userEvent.click(button("Look: Borealis"));
  expect(shown()).not.toContain(CORAL);
  await switchTo("Acme");
  await expect.poll(shown).toContain(CORAL);
});

it("lets go of colors kept from before they belonged to a brand", () => {
  localStorage.setItem(
    "board-studio:last:story-covers",
    JSON.stringify({ main: "#ff7a59", size: "square" })
  );
  show();
  expect(shown().slice(0, 3)).toEqual(ACME);
  expect(
    document.querySelector('[aria-label^="Output"]')?.getAttribute("aria-label")
  ).toContain("1:1");
});
