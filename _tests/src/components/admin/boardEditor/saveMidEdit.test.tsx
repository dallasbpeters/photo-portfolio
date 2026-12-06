import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DrawTool } from "../../../../../src/boards/drawing/drawing";
import { useBoardHistory } from "../../../../../src/boards/hooks/useBoardHistory";
import type { Board, BoardItem, BoardWire } from "../../../../../src/types";

/**
 * An edit made while a save is in flight must stay unsaved, so it gets its own
 * save. It used to be marked clean when the earlier save landed: the board
 * looked saved, the debounce never came, and the edit was gone on reload.
 */

const loaded = {
  id: "b1",
  items: [{ height: 10, id: "a", kind: "text", width: 10, x: 0, y: 0, z: 1 }],
  sources: [],
  title: "Board",
  updatedAt: "2026-11-30T00:00:00.000Z",
  wires: [],
};

/** Each save, held open until the test lets it land. */
const saves: { items: BoardItem[]; land: () => void }[] = [];

vi.mock("../../../../../src/services/portfolioService", () => ({
  apiBase: () => "",
  authStorage: { getToken: () => "t", getUser: () => null },
  boardsApi: {
    flush: async () => null,
    get: async () => loaded,
    update: (_id: string, body: { items: BoardItem[] }) =>
      new Promise((resolve) => {
        saves.push({ items: body.items, land: () => resolve(loaded) });
      }),
  },
  jsonHeaders: () => ({}),
  portfolioService: { getPhotos: async () => [] },
  readPageError: async () => "",
}));
vi.mock("../../../../../src/services/comments", () => ({
  commentsApi: { list: async () => [] },
}));
vi.mock("../../../../../src/components/admin/ConfirmProvider", () => ({
  useConfirm: () => ({ confirm: async () => true, prompt: async () => null }),
}));

const { useBoardDocument } = await import(
  "../../../../../src/components/admin/boardEditor/useBoardDocument"
);

let host: HTMLDivElement | null = null;
let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

/** Stable, as the editor's setters are: the load effect depends on them. */
const noop = () => undefined;

let state = { isDirty: false, items: [] as BoardItem[] };
let doc: ReturnType<typeof useBoardDocument> | null = null;

function Probe() {
  const [board, setBoard] = useState<Board | null>(null);
  const [items, setItems] = useState<BoardItem[]>([]);
  const [wires, setWires] = useState<BoardWire[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [, setDrawTool] = useState<DrawTool | null>(null);
  const history = useBoardHistory();
  doc = useBoardDocument({
    board,
    boardId: "b1",
    history,
    isDirty,
    isLoaded,
    items,
    setBoard,
    setComments: noop,
    setDrawTool,
    setIsDirty,
    setIsInserting: noop,
    setIsLoaded,
    setIsPublishing: noop,
    setIsSaving: noop,
    setItems,
    setPhotos: noop,
    setSources: noop,
    setWires,
    sources: [],
    wires,
  } as unknown as Parameters<typeof useBoardDocument>[0]);
  state = { isDirty, items };
  return null;
}

const moveTo = (x: number) =>
  act(() => doc?.change(state.items.map((i) => ({ ...i, x }))));

describe("saving while editing", () => {
  it("keeps an edit made mid-save unsaved, and saves it next", async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(<Probe />));
    await vi.waitFor(() => expect(state.items).toHaveLength(1));

    moveTo(100);
    // The debounce fires and the first save goes out, carrying x = 100.
    await vi.waitFor(() => expect(saves).toHaveLength(1), { timeout: 3000 });
    expect(saves[0]?.items[0]?.x).toBe(100);

    // Moved again while that save is still out.
    moveTo(200);
    await act(async () => {
      saves[0]?.land();
      await Promise.resolve();
    });

    expect(state.isDirty).toBe(true);
    await vi.waitFor(() => expect(saves).toHaveLength(2), { timeout: 3000 });
    expect(saves[1]?.items[0]?.x).toBe(200);
    await act(async () => {
      saves[1]?.land();
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(state.isDirty).toBe(false));
  });
});
