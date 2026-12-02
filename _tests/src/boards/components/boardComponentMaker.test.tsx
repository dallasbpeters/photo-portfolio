import "../../../../src/index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type {
  BrandComponent,
  Draft,
} from "../../../../src/boards/components/model";
import type { BoardItem } from "../../../../src/types";

/**
 * Make component straight on the board, as on Framer's canvas: two texts
 * selected and right-clicked become one copy of a new component where they
 * were, and a copy offers Edit component (its states live there).
 */

let saved: BrandComponent[] = [];
vi.mock("../../../../src/boards/creative/components/componentsApi", () => ({
  componentsApi: {
    list: () => Promise.resolve(saved),
    remove: () => Promise.resolve(),
    save: (d: Draft) => {
      const out: BrandComponent = {
        ...d,
        id: "0b9f3c1e-6b8a-4e3c-9f55-2c1d4e5f6a7b",
        kitId: "kit",
        updatedAt: "v1",
      };
      saved = [out];
      return Promise.resolve(out);
    },
  },
}));
vi.mock("../../../../src/boards/brand/ActiveBrand", async (load) => ({
  ...(await load<typeof import("../../../../src/boards/brand/ActiveBrand")>()),
  useActiveBrand: () => ({
    kit: { id: "kit", name: "RoleModel", resolvedDoc: null },
    kits: [],
    setKitId: () => undefined,
  }),
}));
vi.mock("../../../../src/components/admin/ConfirmProvider", () => ({
  useConfirm: () => ({
    confirm: () => Promise.resolve(true),
    prompt: () => Promise.resolve("Clouds"),
  }),
}));

const { BoardLayerProviders } = await import(
  "../../../../src/boards/components/BoardComponentMaker"
);
const { CanvasMenu } = await import("../../../../src/boards/panels/CanvasMenu");

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

const text = (id: string, x: number): BoardItem => ({
  body: id,
  config: null,
  creditName: null,
  creditUrl: null,
  fontSize: 24,
  height: 40,
  id,
  imageUrl: null,
  kind: "text",
  nodeType: null,
  photoId: null,
  result: null,
  runError: null,
  runState: null,
  textStyle: null,
  thumbUrl: null,
  width: 120,
  x,
  y: 500,
  z: 3,
});

const settle = () =>
  act(async () => await new Promise((r) => setTimeout(r, 30)));

const menuFor = (items: BoardItem[], selection: BoardItem[]) => {
  let latest = items;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <BoardLayerProviders
        items={items}
        onChange={(next) => {
          latest = next;
        }}
        selectionRef={{ current: selection.map((i) => i.id) }}
      >
        <CanvasMenu
          items={items}
          menu={{ frame: null, point: { x: 10, y: 10 }, selection }}
          onArrange={() => undefined}
          onBringToFront={() => undefined}
          onCopyFrame={() => undefined}
          onDismiss={() => undefined}
          onExport={() => undefined}
          onGroup={() => undefined}
          onSaveElement={() => undefined}
          onSendToBack={() => undefined}
          wires={[]}
        />
      </BoardLayerProviders>
    )
  );
  return () => latest;
};

const row = (label: string) =>
  [...document.querySelectorAll<HTMLButtonElement>(".panel-row")].find((b) =>
    b.textContent?.includes(label)
  );

it("makes a component from texts on the board, where they were", async () => {
  const a = text("a", 100);
  const b = text("b", 300);
  const items = menuFor([a, b], [a, b]);
  act(() => row("Make component")?.click());
  await settle();
  expect(items().map((i) => i.kind)).toEqual(["component"]);
  expect(items()[0]).toMatchObject({ height: 40, width: 320, x: 100, y: 500 });
  expect(saved[0]?.name).toBe("Clouds");
  expect(saved[0]?.layers.map((l) => l.x)).toEqual([0, 200]);
});

it("offers Edit component on a copy instead of making one", () => {
  const opened: string[] = [];
  const listen = (e: Event) =>
    opened.push((e as CustomEvent<{ componentId: string }>).detail.componentId);
  window.addEventListener("board-component-editor-open", listen);
  const copy = {
    ...text("c", 0),
    config: { component: "0b9f3c1e-6b8a-4e3c-9f55-2c1d4e5f6a7b", props: {} },
    kind: "component",
  } as BoardItem;
  menuFor([copy], [copy]);
  expect(row("Make component")).toBeUndefined();
  act(() => row("Edit component")?.click());
  expect(opened).toEqual(["0b9f3c1e-6b8a-4e3c-9f55-2c1d4e5f6a7b"]);
  window.removeEventListener("board-component-editor-open", listen);
});
