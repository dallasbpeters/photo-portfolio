import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import type { BrandComponent } from "../../../../../src/boards/components/model";
import { useBoardInserts } from "../../../../../src/components/admin/boardEditor/useBoardInserts";
import type { BoardItem } from "../../../../../src/types";

/**
 * The insert panel's Components tab: a click places an instance, selects it
 * and closes the panel. The editor once handed the selection a list of ids
 * where it takes the item, which stopped main from compiling.
 */
it("places a brand component, selects it and closes the insert panel", async () => {
  const probe: { api: ReturnType<typeof useBoardInserts> | null } = {
    api: null,
  };
  const changes: BoardItem[][] = [];
  const selected: (BoardItem | null)[] = [];
  const picking: boolean[] = [];
  function Probe() {
    probe.api = useBoardInserts({
      boardId: "board",
      change: (next) => changes.push(next),
      dropPoint: () => ({ x: 10, y: 20 }),
      items: [],
      select: (item) => selected.push(item),
      setAutoEditId: () => undefined,
      setElementDraft: () => undefined,
      setIsPicking: (open) => picking.push(open),
      viewCentreRef: { current: null },
      wires: [],
    });
    return null;
  }
  const host = document.createElement("div");
  const root = createRoot(host);
  await act(() => root.render(<Probe />));

  const component = {
    height: 120,
    id: "00000000-0000-4000-8000-0000000000c1",
    name: "Card",
    width: 240,
  } as BrandComponent;
  act(() => probe.api?.addComponent(component));

  const placed = changes.at(-1)?.at(-1);
  expect(placed?.kind).toBe("component");
  expect(placed).toMatchObject({ x: 10, y: 20 });
  expect(selected).toEqual([placed]);
  expect(picking).toEqual([false]);
  await act(() => root.unmount());
});
