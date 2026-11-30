import "../../../../../src/index.css";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type {
  BrandComponent,
  Draft,
} from "../../../../../src/boards/components/model";
import { makeStack } from "../../../../../src/boards/stack/stackCommands";
import type { BoardItem } from "../../../../../src/types";

/** A component whose outer layer is an auto layout: its fill is settable. */

let saved: BrandComponent[] = [];
vi.mock("../../../../../src/boards/creative/components/componentsApi", () => ({
  componentsApi: {
    list: () => Promise.resolve(saved),
    remove: () => Promise.resolve(),
    save: (d: Draft & { id?: string }) => {
      const out: BrandComponent = {
        ...d,
        id: d.id ?? "0b9f3c1e-6b8a-4e3c-9f55-2c1d4e5f6a7c",
        kitId: "kit",
        props: d.props,
        updatedAt: "v1",
      };
      saved = [out];
      return Promise.resolve(out);
    },
  },
}));
vi.mock("../../../../../src/boards/brand/ActiveBrand", async (load) => ({
  ...(await load<
    typeof import("../../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({
    kit: { id: "kit", name: "RoleModel", resolvedDoc: null },
    kits: [],
    setKitId: () => undefined,
  }),
}));
vi.mock("../../../../../src/components/admin/ConfirmProvider", () => ({
  useConfirm: () => ({
    confirm: () => Promise.resolve(true),
    prompt: () => Promise.resolve("Card"),
  }),
}));

const { CreativeEditor } = await import(
  "../../../../../src/boards/creative/CreativeEditor"
);
const { ComponentEditorHost } = await import(
  "../../../../../src/boards/components/ComponentEditorHost"
);

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});
beforeAll(async () => {
  await page.viewport(1440, 900);
});

const base = {
  body: null,
  config: null,
  creditName: null,
  creditUrl: null,
  fontSize: null,
  imageUrl: null,
  nodeType: null,
  photoId: null,
  result: null,
  runError: null,
  runState: null,
  textStyle: null,
  thumbUrl: null,
};
const frame: BoardItem = {
  ...base,
  body: "A",
  height: 540,
  id: "fa",
  kind: "frame",
  width: 360,
  x: 0,
  y: 0,
  z: 0,
};
const label: BoardItem = {
  ...base,
  body: "Caption",
  fontSize: 20,
  height: 30,
  id: "t",
  kind: "text",
  width: 100,
  x: 40,
  y: 40,
  z: 2,
};
const made = makeStack([frame, label], ["t"]);
if (!made) {
  throw new Error("no stack");
}
const start = made.items.map((i) =>
  i.id === made.id ? { ...i, config: { ...i.config, fill: "#123456" } } : i
);

let latest: BoardItem[] = [];
function Harness() {
  const [items, setItems] = useState(start);
  latest = items;
  return (
    <>
      <CreativeEditor
        frameId="fa"
        items={items}
        onChange={setItems}
        onClose={() => undefined}
      />
      <ComponentEditorHost />
    </>
  );
}

const button = (text: string) => {
  const found = [...scope().querySelectorAll("button")].find((b) =>
    (b.textContent ?? "").trim().includes(text)
  );
  if (!found) {
    throw new Error(`no button ${text}`);
  }
  return found;
};
const settle = () =>
  act(async () => await new Promise((r) => setTimeout(r, 30)));
/** The component's own screen while it is open, else the page. */
const scope = (): ParentNode =>
  document.querySelector(".component-screen") ?? document;
const rows = () => [
  ...scope().querySelectorAll<HTMLElement>(".creative__layer-row"),
];

it("offers the outer auto layout's fill, open and on a copy", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<Harness />));
  await settle();

  act(() => rows()[0]?.click());
  act(() => button("Make component").click());
  await settle();
  expect(latest.filter((i) => i.kind === "component")).toHaveLength(1);
  // The caption the auto layout holds went into the component with it.
  expect(latest.some((i) => i.id === "t")).toBe(false);
  expect(saved[0]?.layers).toHaveLength(2);

  // On the copy: the auto layout's fill is a property from the start, and
  // what else it offers is named for what it is.
  expect(saved[0]?.props.map((p) => [p.name, p.field])).toEqual([
    ["Caption", "body"],
    ["Fill", "fill"],
  ]);
  expect(document.querySelector(".components__prop--color")).not.toBeNull();
  const adds = [
    ...document.querySelectorAll<HTMLElement>(".components__add button"),
  ].map((b) => b.textContent ?? "");
  expect(adds.some((t) => t.includes("Auto layout · Outline"))).toBe(true);

  // Open: the auto layout picked offers Fill to expose.
  act(() => button("Edit component").click());
  await settle();
  const auto = rows().find((r) => r.textContent?.includes("Auto layout"));
  act(() => auto?.click());
  const expose = [
    ...scope().querySelectorAll<HTMLElement>(".components__expose button"),
  ].map((b) => (b.textContent ?? "").trim());
  expect(expose).toContain("Fill");
  expect(expose).toContain("Outline");
});
