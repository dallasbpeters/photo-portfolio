import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { AirtableContent } from "../../../../config/airtable";
import { EMPTY_KIT } from "../../../../config/brandKit";
import type { BrandKit } from "../../../../services/brandKitService";

const KIT = {
  id: "k1",
  name: "Acme",
  parentId: null,
  resolvedDoc: {
    ...EMPTY_KIT,
    palette: [
      { id: "blue", name: "Primary", role: "", value: "#0b41e0" },
      { id: "mint", name: "Mint", role: "", value: "#00ab8c" },
      { id: "yellow", name: "Yellow", role: "", value: "#e3c51f" },
      { id: "field", name: "Field", role: "", value: "#ffffff" },
      { id: "ink", name: "Ink", role: "", value: "#080807" },
    ],
  },
} as unknown as BrandKit;

vi.mock("../../../../hooks/useBrandKits", () => ({
  useBrandKits: () => ({
    error: undefined,
    isLoading: false,
    kits: [KIT],
    refresh: vi.fn(),
  }),
}));

const { ActiveBrandProvider } = await import(
  "../../../../boards/brand/ActiveBrand"
);
const { CoverMaker } = await import(
  "../../../../boards/studio/covers/CoverMaker"
);
const { airtableApi } = await import("../../../../services/airtableApi");

// Real presses, which move the focus as a person's do, land out of act.
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = false;

const text = (value: string) => ({ kind: "text" as const, text: value });

/** Buttons that say more after their name. */
const BODY = /^Body/;
const DRAFTING = /^Drafting/;
const PICTURE = /^Picture/;
const TO_THE_TABLE = /^Back to the table/;
const PIXEL = "https://example.com/picture.png";

const PROMPTS: AirtableContent = {
  fields: [
    { id: "t", name: "Title", type: "singleLineText" },
    { id: "s", name: "Scene", type: "multilineText" },
    { id: "m", name: "Main Color", type: "singleLineText" },
    { id: "g", name: "Ground Color", type: "singleLineText" },
  ],
  primaryFieldId: "t",
  records: [
    {
      id: "r1",
      values: {
        g: text("Field"),
        m: text("Mint"),
        s: text("Two sheets, one above the other"),
        t: text("Back to the table"),
      },
    },
  ],
};

const PAGES: AirtableContent = {
  fields: [
    { id: "t", name: "Title", type: "singleLineText" },
    { id: "b", name: "Body", type: "multilineText" },
    { id: "p", name: "Picture", type: "multipleAttachments" },
  ],
  primaryFieldId: "t",
  records: [
    {
      id: "r1",
      values: {
        b: text("Checking a draft against its tables"),
        p: { kind: "picture", pictureId: "att1", preview: PIXEL },
        t: text("Drafting"),
      },
    },
  ],
};

let root: Root | null = null;

const show = (content: AirtableContent) => {
  vi.spyOn(airtableApi, "link").mockResolvedValue({
    link: { baseId: "app1", label: "Site / Pages", tableId: "tbl1" },
    ready: true,
  });
  vi.spyOn(airtableApi, "records").mockResolvedValue(content);
  const host = document.createElement("div");
  document.body.append(host);
  const made = createRoot(host);
  root = made;
  act(() =>
    made.render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <ActiveBrandProvider boardId="covers">
          <CoverMaker keepLabel="Save" onKeep={vi.fn()} patterns />
        </ActiveBrandProvider>
      </SWRConfig>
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

const button = (name: string | RegExp) => page.getByRole("button", { name });
const words = () => document.querySelector("textarea")?.value;
const shown = () =>
  [...document.querySelectorAll<HTMLElement>(".pill-stack span")].map(
    (dot) => dot.style.background
  );

it("fills the scene and its colors from a row, in one press", async () => {
  show(PROMPTS);
  await userEvent.click(button("Fill from Airtable"));
  await userEvent.click(button(TO_THE_TABLE));
  await expect.poll(words).toBe("Two sheets, one above the other");
  expect(shown()[0]).toBe("rgb(0, 171, 140)");
  expect(shown()[3]).toBe("rgb(255, 255, 255)");
  await expect
    .element(button("Start from: An exact scene"))
    .toBeInTheDocument();
});

it("takes another table a cell at a time", async () => {
  const picture = vi
    .spyOn(airtableApi, "picture")
    .mockResolvedValue({ url: PIXEL });
  show(PAGES);
  await userEvent.click(button("Fill from Airtable"));
  await userEvent.click(button(DRAFTING));
  await userEvent.click(button(BODY));
  await expect.poll(words).toBe("Checking a draft against its tables");
  await userEvent.click(button("Fill from Airtable"));
  await userEvent.click(button(DRAFTING));
  await userEvent.click(button(PICTURE));
  await expect.element(button("Look: Acme, 1 reference")).toBeInTheDocument();
  expect(picture).toHaveBeenCalledWith("k1", "r1", "att1", null);
});

it("uses a table of its own, and never links it to the brand", async () => {
  const link = vi.spyOn(airtableApi, "saveLink");
  vi.spyOn(airtableApi, "bases").mockResolvedValue([
    { id: "app2", name: "Content" },
  ]);
  vi.spyOn(airtableApi, "tables").mockResolvedValue([
    { fields: [], id: "tbl2", name: "Cover Prompts", primaryFieldId: "t" },
  ]);
  show(PROMPTS);
  await userEvent.click(button("Fill from Airtable"));
  await userEvent.click(button("Change table"));
  await userEvent.click(page.getByRole("combobox", { name: "Airtable base" }));
  await userEvent.click(page.getByRole("option", { name: "Content" }));
  await userEvent.click(page.getByRole("combobox", { name: "Airtable table" }));
  await userEvent.click(page.getByRole("option", { name: "Cover Prompts" }));
  await userEvent.click(button("Use this table"));
  await expect
    .element(page.getByText("Content / Cover Prompts"))
    .toBeInTheDocument();
  expect(airtableApi.records).toHaveBeenLastCalledWith("k1", {
    baseId: "app2",
    label: "Content / Cover Prompts",
    tableId: "tbl2",
  });
  expect(link).not.toHaveBeenCalled();
});
