import "../../../src/index.css";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { BoardCanvas } from "../../../src/boards/BoardCanvas";
import type { BoardItem, BoardWire } from "../../../src/types";

/**
 * The canvas itself: what it draws, what it lets you pick up, and what it
 * refuses when the board is not yours.
 *
 * Worth testing in a real browser rather than reasoned about. Every failure
 * here is silent — an item drawn at the wrong place still looks like an item, a
 * selection that never reaches the editor looks exactly like a tool bar that
 * chose not to appear, and a read-only board that quietly accepts a drag looks
 * fine until a visitor's rearrangement is autosaved over the owner's.
 *
 * The geometry assertions are the point of using Chromium: these positions come
 * from real layout against a real transform, which jsdom cannot produce.
 */

let host: HTMLDivElement | null = null;
let root: Root | null = null;

const flush = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

afterEach(() => {
  root?.unmount();
  host?.remove();
  host = null;
  root = null;
});

const item = (over: Partial<BoardItem> & { id: string }): BoardItem => ({
  body: null,
  config: null,
  creditName: null,
  creditUrl: null,
  fontSize: null,
  height: 200,
  imageUrl: "https://example.test/a.png",
  kind: "reference",
  nodeType: null,
  photoId: null,
  result: null,
  runError: null,
  runState: null,
  textStyle: null,
  thumbUrl: null,
  width: 200,
  x: 100,
  y: 100,
  z: 1,
  ...over,
});

interface Harness {
  box: HTMLDivElement;
  changed: BoardItem[][];
  selected: (BoardItem | null)[];
  wired: BoardWire[][];
}

const render = async (
  items: BoardItem[],
  extra: Record<string, unknown> = {}
): Promise<Harness> => {
  const changed: BoardItem[][] = [];
  const selected: (BoardItem | null)[] = [];
  const wired: BoardWire[][] = [];
  host = document.createElement("div");
  // A real size: the canvas frames its content against the container, and a
  // zero-height host would put every item at the same place.
  host.style.width = "1200px";
  host.style.height = "800px";
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <BoardCanvas
      boardId="board-1"
      items={items}
      keyOf={(i) => i.id}
      onChange={(next) => changed.push(next)}
      onSelectionChange={(i) => selected.push(i)}
      onWiresChange={(next) => wired.push(next)}
      {...extra}
    />
  );
  await flush();
  return { box: host, changed, selected, wired };
};

/** Every item the canvas has drawn, in DOM order. */
const drawn = (box: HTMLElement): HTMLElement[] =>
  Array.from(box.querySelectorAll<HTMLElement>("div.board-item"));

const press = async (el: Element, over: Partial<PointerEventInit> = {}) => {
  el.dispatchEvent(
    new PointerEvent("pointerdown", {
      bubbles: true,
      button: 0,
      cancelable: true,
      isPrimary: true,
      pointerId: 1,
      ...over,
    })
  );
  await flush();
};

describe("BoardCanvas — drawing what it is given", () => {
  it("draws one element per item", async () => {
    const { box } = await render([
      item({ id: "a" }),
      item({ id: "b", x: 600 }),
      item({ id: "c", y: 600 }),
    ]);
    expect(drawn(box)).toHaveLength(3);
  });

  it("draws nothing for an empty board, without failing", async () => {
    const { box } = await render([]);
    expect(drawn(box)).toHaveLength(0);
  });

  it("gives each item its own size in canvas units", async () => {
    const { box } = await render([item({ height: 120, id: "a", width: 480 })]);
    const [el] = drawn(box);
    // Read off the inline style rather than the rendered box: the rendered box
    // is scaled by whatever zoom the canvas chose to frame the content at.
    expect(el?.style.width).toBe("480px");
    expect(el?.style.height).toBe("120px");
  });

  it("places items apart when their coordinates differ", async () => {
    const { box } = await render([
      item({ id: "a", x: 100, y: 100 }),
      item({ id: "b", x: 900, y: 700 }),
    ]);
    const [a, b] = drawn(box);
    const first = a?.getBoundingClientRect();
    const second = b?.getBoundingClientRect();
    expect(second?.left ?? 0).toBeGreaterThan(first?.left ?? 0);
    expect(second?.top ?? 0).toBeGreaterThan(first?.top ?? 0);
  });

  it("keeps drawing an item that has no picture yet", async () => {
    // A generation in flight has no URL. Dropping it from the canvas would make
    // a node vanish for the two minutes it is working.
    const { box } = await render([
      item({ id: "a", imageUrl: null, kind: "op", nodeType: "generate" }),
    ]);
    expect(drawn(box)).toHaveLength(1);
  });
});

describe("BoardCanvas — selection", () => {
  it("reports the item that was pressed", async () => {
    const { box, selected } = await render([
      item({ id: "a" }),
      item({ id: "b", x: 600 }),
    ]);
    const [first] = drawn(box);
    if (!first) {
      throw new Error("nothing drawn");
    }
    await press(first);
    expect(selected.at(-1)?.id).toBe("a");
  });

  it("rings the selected item so it is visible as well as reported", async () => {
    const { box } = await render([item({ id: "a" })]);
    const [el] = drawn(box);
    if (!el) {
      throw new Error("nothing drawn");
    }
    await press(el);
    expect(el.className).toContain("board-item--selected");
  });

  it("moves the selection when another item is pressed", async () => {
    const { box, selected } = await render([
      item({ id: "a" }),
      item({ id: "b", x: 600 }),
    ]);
    const [first, second] = drawn(box);
    if (!(first && second)) {
      throw new Error("nothing drawn");
    }
    await press(first);
    await press(second);
    expect(selected.at(-1)?.id).toBe("b");
  });

  it("does not report a selection for a right-click", async () => {
    // A right-click opens the menu and must not begin a drag — letting it
    // through meant the menu opened over a gesture holding stale positions.
    const { box, selected } = await render([item({ id: "a" })]);
    const before = selected.length;
    const [el] = drawn(box);
    if (!el) {
      throw new Error("nothing drawn");
    }
    await press(el, { button: 2 });
    expect(selected.length).toBe(before);
  });

  it("treats a Control-click as the right-click it is on a Mac", async () => {
    // The browser reports it as button 0, then opens the context menu.
    const { box, selected } = await render([item({ id: "a" })]);
    const before = selected.length;
    const [el] = drawn(box);
    if (!el) {
      throw new Error("nothing drawn");
    }
    await press(el, { ctrlKey: true });
    expect(selected.length).toBe(before);
  });

  it("starts no selection box from a Control-click on empty board", async () => {
    // The menu swallowed the release, so a box begun here never ended: it
    // followed the pointer and selected the whole board.
    const { box } = await render([
      item({ id: "a" }),
      item({ id: "b", x: 400 }),
    ]);
    const surface = box.querySelector(".board-canvas__surface");
    if (!surface) {
      throw new Error("no surface");
    }
    await press(surface, { clientX: 5, clientY: 5, ctrlKey: true });
    surface.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        clientX: 1100,
        clientY: 700,
        pointerId: 1,
      })
    );
    await flush();
    expect(box.querySelector(".board-canvas__marquee")).toBeNull();
    expect(box.querySelectorAll(".board-item--selected").length).toBe(0);
  });
});

describe("BoardCanvas — a board that is not yours", () => {
  it("draws every item exactly as an editable board does", async () => {
    const { box } = await render(
      [item({ id: "a" }), item({ id: "b", x: 600 })],
      { readOnly: true }
    );
    expect(drawn(box)).toHaveLength(2);
  });

  it("never rings an item, because there is nothing to do with one", async () => {
    const { box } = await render([item({ id: "a" })], { readOnly: true });
    const [el] = drawn(box);
    if (!el) {
      throw new Error("nothing drawn");
    }
    await press(el);
    expect(el.className).not.toContain("board-item--selected");
  });

  it("does not change the arrangement when an item is pressed", async () => {
    // The real hazard: a visitor's accidental drag being autosaved over the
    // owner's board. Nothing a read-only canvas does may reach onChange.
    const { box, changed } = await render([item({ id: "a" })], {
      readOnly: true,
    });
    const [el] = drawn(box);
    if (!el) {
      throw new Error("nothing drawn");
    }
    await press(el);
    expect(changed).toHaveLength(0);
  });
});

describe("BoardCanvas — wires", () => {
  it("draws a board that has wires without touching them", async () => {
    const wires: BoardWire[] = [
      {
        id: "w1",
        sourceItemId: "a",
        sourcePort: "out",
        targetItemId: "b",
        targetPort: "image",
      },
    ];
    const { box, wired } = await render(
      [
        item({ id: "a" }),
        item({ id: "b", kind: "op", nodeType: "generate", x: 600 }),
      ],
      { wires }
    );
    expect(drawn(box)).toHaveLength(2);
    // Rendering is not an edit. A wire change reported on mount would mark the
    // board dirty and autosave it the moment it was opened.
    expect(wired).toHaveLength(0);
  });

  it("does not report a change merely for having been rendered", async () => {
    const { changed } = await render([item({ id: "a" }), item({ id: "b" })]);
    expect(changed).toHaveLength(0);
  });
});

describe("BoardCanvas — painting over things", () => {
  it("paints over an item instead of picking it up and moving it", async () => {
    const { box, changed } = await render([item({ id: "a" })], {
      drawStyle: { fill: "#00000000", stroke: "#ff0000", strokeWidth: 4 },
      drawTool: "brush",
      onDraw: () => undefined,
    });
    const [el] = drawn(box);
    if (!el) {
      throw new Error("no item");
    }
    const at = el.getBoundingClientRect();
    const x = at.left + at.width / 2;
    const y = at.top + at.height / 2;
    await press(el, { clientX: x, clientY: y });
    for (const step of [20, 60, 120]) {
      const move = {
        bubbles: true,
        clientX: x + step,
        clientY: y + step,
        pointerId: 1,
      };
      el.dispatchEvent(new PointerEvent("pointermove", move));
      window.dispatchEvent(new PointerEvent("pointermove", move));
    }
    el.dispatchEvent(
      new PointerEvent("pointerup", { bubbles: true, pointerId: 1 })
    );
    window.dispatchEvent(
      new PointerEvent("pointerup", { bubbles: true, pointerId: 1 })
    );
    await flush();
    // The bug: the press had also picked the item up, so after the stroke the
    // item followed the pointer around.
    const after = {
      bubbles: true,
      clientX: x + 300,
      clientY: y + 300,
      pointerId: 1,
    };
    el.dispatchEvent(new PointerEvent("pointermove", after));
    await flush();
    const moved = changed.flat().find((i) => i.id === "a" && i.x !== 100);
    expect(moved).toBeUndefined();
  });
});

describe("BoardCanvas — a designed frame", () => {
  it("shows no wiring dots or delete button on the frame's own layers", async () => {
    const words = item({
      body: "Assets over Hours",
      height: 80,
      id: "t",
      imageUrl: null,
      kind: "text",
      width: 300,
      x: 150,
      y: 150,
    });
    const loose = item({
      body: "Loose",
      id: "l",
      imageUrl: null,
      kind: "text",
      x: 900,
      y: 100,
    });
    const frame = item({
      config: { designed: true },
      height: 500,
      id: "f",
      imageUrl: null,
      kind: "frame",
      width: 500,
      x: 100,
      y: 100,
      z: 0,
    });
    const { box } = await render([frame, words, loose]);
    const inFrame = box.querySelector(".board-item--in-frame") as HTMLElement;
    expect(inFrame).not.toBeNull();
    const hidden = (el: Element, sel: string) =>
      [...el.querySelectorAll<HTMLElement>(sel)].every(
        (found) => getComputedStyle(found).display === "none"
      );
    expect(hidden(inFrame, ".board-item__port")).toBe(true);
    expect(hidden(inFrame, ".board-item__delete")).toBe(true);
    // A loose text item keeps its dot, so this isn't passing by accident.
    const looseBox = drawn(box).find((el) => el.textContent?.includes("Loose"));
    expect(looseBox?.querySelector(".board-item__port")).not.toBeNull();
    expect(hidden(looseBox as Element, ".board-item__port")).toBe(false);
  });

  it("draws its images and nested frames without an outline", async () => {
    const frame = item({
      config: { designed: true },
      height: 500,
      id: "f",
      imageUrl: null,
      kind: "frame",
      width: 500,
      x: 100,
      y: 100,
      z: 0,
    });
    const logo = item({ height: 80, id: "logo", width: 160, x: 400, y: 480 });
    const group = item({
      body: "Logo",
      height: 120,
      id: "g",
      imageUrl: null,
      kind: "frame",
      width: 220,
      x: 370,
      y: 460,
    });
    const { box } = await render([frame, group, logo]);
    const inside = [
      ...box.querySelectorAll<HTMLElement>(".board-item--in-frame"),
    ];
    expect(inside).toHaveLength(2);
    for (const el of inside) {
      expect(getComputedStyle(el).outlineStyle).toBe("none");
    }
    const nested = inside.find((el) => el.querySelector(".frame-body"));
    const body = nested?.querySelector(".frame-body") as HTMLElement;
    expect(getComputedStyle(body).borderTopStyle).toBe("none");
    expect(
      getComputedStyle(body.querySelector(".frame-body__row") as HTMLElement)
        .display
    ).toBe("none");
  });
});
