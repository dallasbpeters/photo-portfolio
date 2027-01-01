import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { FixedBrand } from "../../../../boards/brand/ActiveBrand";
import { CoverMaker } from "../../../../boards/studio/covers/CoverMaker";
import { EMPTY_KIT } from "../../../../config/brandKit";
import type { BrandKit } from "../../../../services/brandKitService";
import { coversApi } from "../../../../services/coverService";

// Real presses, which move the focus as a person's do, land out of act.
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = false;

const color = (name: string, value: string) => ({
  id: name.toLowerCase(),
  name,
  role: "",
  value,
});

const kit = {
  id: "k1",
  name: "Acme",
  resolvedDoc: {
    ...EMPTY_KIT,
    palette: [
      color("Blue", "#0b41e0"),
      color("Mint", "#00ab8c"),
      color("Yellow", "#e3c51f"),
      color("Night", "#2c312b"),
      color("Coral", "#ff7a59"),
      color("Sky", "#7f9fff"),
    ],
  },
} as unknown as BrandKit;

let root: Root | null = null;

const show = () => {
  const host = document.createElement("div");
  document.body.append(host);
  const made = createRoot(host);
  root = made;
  act(() =>
    made.render(
      <FixedBrand kit={kit}>
        <CoverMaker keepLabel="Save" onKeep={vi.fn()} patterns />
      </FixedBrand>
    )
  );
};

beforeEach(() => localStorage.clear());

afterEach(() => {
  act(() => root?.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

const button = (name: string) =>
  page.getByRole("button", { exact: true, name });
const popup = () => document.querySelector(".cover-pop, .cover-sheet");
const picker = () => document.querySelector(".color-well__picker");
const hex = () => document.querySelector(".oklch__hex")?.textContent ?? "";
const gone = (find: () => Element | null) => expect.poll(find).toBeNull();

/** Long enough for a popup that is closing to have closed. */
const settle = () => new Promise((done) => setTimeout(done, 400));

describe.each([
  ["a desktop's dropdown", 1280, 800],
  ["a phone's sheet", 390, 844],
])("picking a color in %s", (_, width, height) => {
  beforeEach(async () => {
    await page.viewport(width, height);
    show();
    await userEvent.click(button("Look: Acme"));
    await userEvent.click(button("Main color"));
    await expect.poll(picker).not.toBeNull();
  });

  it("uses the color, by every way there is, and stays open", async () => {
    const before = hex();
    await userEvent.click(page.getByLabelText("Lightness and chroma"));
    await expect.poll(hex).not.toBe(before);
    const fromPlane = hex();
    await userEvent.click(page.getByRole("slider", { name: "Hue" }));
    await expect.poll(hex).not.toBe(fromPlane);
    await userEvent.fill(
      page.getByRole("textbox", { name: "OKLCH or hex" }),
      "#ff7a59"
    );
    await expect.poll(hex).toContain("#ff7a59");
    await settle();
    await userEvent.click(button("Sky"));
    await expect.poll(hex).toContain("#7f9fff");
    await settle();
    expect(picker()).not.toBeNull();
    expect(popup()).not.toBeNull();

    // A press beside the picker puts only the picker away.
    await userEvent.click(button("Close Main color"), {
      position: { x: 4, y: 4 },
    });
    await gone(picker);
    await settle();
    expect(popup()).not.toBeNull();
    await expect.element(button("Back to the brand's")).toBeInTheDocument();
  });

  it("closes one thing for each Escape", async () => {
    await userEvent.click(button("Coral"));
    await userEvent.keyboard("{Escape}");
    await gone(picker);
    await settle();
    expect(popup()).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    await gone(popup);
  });
});

it("keeps a pattern's dropdown open too", async () => {
  await page.viewport(1280, 800);
  show();
  await userEvent.click(button("Start from: An exact scene"));
  await userEvent.click(page.getByRole("button", { name: "A pattern" }));
  await userEvent.click(button("Look: Acme"));
  const wells = () =>
    document.querySelectorAll<HTMLButtonElement>(
      ".cover-pop .color-well__swatch"
    );
  await expect.poll(() => wells().length).toBeGreaterThan(0);
  await userEvent.click(wells()[0] as HTMLButtonElement);
  await userEvent.click(button("Coral"));
  await expect.poll(hex).toContain("#ff7a59");
  await settle();
  expect(picker()).not.toBeNull();
  expect(popup()).not.toBeNull();
});

it("sends the four colors shown, and not the rest of the brand", async () => {
  const make = vi.spyOn(coversApi, "make").mockRejectedValue(new Error("no"));
  await page.viewport(1280, 800);
  show();
  await userEvent.click(button("Look: Acme"));
  await userEvent.click(button("Main color"));
  await userEvent.click(button("Coral"));
  await userEvent.keyboard("{Escape}");
  await gone(picker);
  await userEvent.keyboard("{Escape}");
  await gone(popup);
  await userEvent.fill(
    page.getByRole("combobox", { name: "What does the picture show?" }),
    "trust"
  );
  await userEvent.click(button("Make 2 covers"));
  await expect.poll(() => make.mock.calls.length).toBeGreaterThan(0);
  const asked = make.mock.calls[0]?.[0];
  expect(asked?.colors).toEqual({
    accent: "#e3c51f",
    ground: "#2c312b",
    main: "#ff7a59",
    second: "#00ab8c",
  });
  expect([...(asked?.brandColors ?? [])].sort()).toEqual([
    "#00ab8c",
    "#2c312b",
    "#e3c51f",
    "#ff7a59",
  ]);
});
