import { act } from "react";
import { createRoot } from "react-dom/client";
import { SWRConfig } from "swr";
import { expect, it, vi } from "vitest";
import { sanitizeKitDoc } from "../../../../../config/brandKit.js";
import { useKitNodes } from "../../../../../src/components/admin/boardEditor/useKitNodes";
import type { BoardItem } from "../../../../../src/types";

const KIT = "00000000-0000-4000-8000-0000000000aa";
const saved: unknown[] = [];

vi.mock("../../../../../src/boards/brand/ActiveBrand", () => ({
  useActiveBrand: () => ({
    kit: { id: KIT, name: "Moss", resolvedDoc: sanitizeKitDoc({}) },
  }),
}));
vi.mock("../../../../../src/boards/creative/components/componentsApi", () => ({
  componentsApi: {
    list: () => Promise.resolve([]),
    save: (draft: Record<string, unknown>) => {
      saved.push(draft);
      return Promise.resolve({
        ...draft,
        id: "00000000-0000-4000-8000-000000000001",
        updatedAt: "1",
      });
    },
  },
}));

const flush = () => new Promise((r) => setTimeout(r, 50));

it("offers every kind of node, and makes the brand's one when it has none", async () => {
  const probe: { api: ReturnType<typeof useKitNodes> | null } = { api: null };
  const changes: BoardItem[][] = [];
  function Probe() {
    probe.api = useKitNodes({
      change: (next) => changes.push(next),
      dropPoint: () => ({ x: 10, y: 20 }),
      items: [],
    });
    return null;
  }
  const host = document.createElement("div");
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <Probe />
      </SWRConfig>
    );
    await flush();
  });
  expect(probe.api?.kitNodes.map((n) => n.role)).toEqual([
    "note",
    "image",
    "drawing",
  ]);

  const drawing = probe.api?.kitNodes.find((n) => n.role === "drawing");
  await act(async () => {
    await probe.api?.addKitNode(drawing?.id ?? "");
    await flush();
  });
  expect(saved).toHaveLength(1);
  expect((saved[0] as { placement: { node: string } }).placement.node).toBe(
    "drawing"
  );
  const placed = changes.at(-1)?.[0];
  expect(placed?.kind).toBe("component");
  expect(placed).toMatchObject({ x: 10, y: 20 });
  act(() => root.unmount());
});
