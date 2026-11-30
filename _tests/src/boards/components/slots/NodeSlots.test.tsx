import "../../../../../src/index.css";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import type { BrandKitDoc } from "../../../../../config/brandKit.js";
import { cleanProps } from "../../../../../config/canvasComponentProps.js";
import {
  type BrandComponent,
  newInstance,
} from "../../../../../src/boards/components/model";
import { nodeStarter } from "../../../../../src/boards/components/nodeStarters";
import { NodeSlots } from "../../../../../src/boards/components/slots/NodeSlots";
import { rememberComponents } from "../../../../../src/boards/components/store";
import type { BoardItem } from "../../../../../src/types";

/**
 * A kit node on the board: its slots sit on the layers they set, and what is
 * typed into one is stored as the copy's property value — the thing every
 * renderer, export and wire reads.
 */

let host: HTMLDivElement | null = null;
let root: Root | null = null;

afterEach(() => {
  root?.unmount();
  host?.remove();
  host = null;
  root = null;
});

const flush = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

const doc = { palette: [], typefaces: [] } as unknown as BrandKitDoc;

const component = (role: "note" | "image" | "drawing"): BrandComponent => {
  const draft = nodeStarter(role, doc);
  return {
    ...draft,
    id: `00000000-0000-4000-8000-00000000000${role.length}`,
    kitId: "00000000-0000-4000-8000-0000000000aa",
    props: cleanProps(draft.props),
    updatedAt: new Date(0).toISOString(),
  };
};

const mount = async (item: BoardItem) => {
  const changes: Record<string, unknown>[] = [];
  host = document.createElement("div");
  host.style.cssText = `position:relative;width:${item.width}px;height:${item.height}px`;
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <NodeSlots item={item} onConfigChange={(c) => changes.push(c)} />
  );
  await flush();
  return { box: host, changes };
};

describe("a kit node's slots", () => {
  it("lets a Note node be typed into, and keeps the words on the copy", async () => {
    const note = component("note");
    rememberComponents([note]);
    const item = newInstance(note, { x: 0, y: 0 }, []);
    const { box, changes } = await mount(item);

    const slot = box.querySelector<HTMLElement>(".node-slot--edit");
    expect(slot).not.toBeNull();
    slot?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    await flush();

    const field = box.querySelector<HTMLTextAreaElement>("textarea");
    if (!field) {
      throw new Error("no field opened");
    }
    // Set the way React reads a typed value.
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value"
    )?.set;
    setValue?.call(field, "Buy film");
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.blur();
    await flush();

    expect(changes.at(-1)?.props).toEqual({ text: "Buy film" });
  });

  it("sits the slot on the layer it sets", async () => {
    const note = component("note");
    rememberComponents([note]);
    const item = newInstance(note, { x: 0, y: 0 }, []);
    const { box } = await mount(item);
    const slot = box.querySelector<HTMLElement>(".node-slot--edit");
    const body = note.layers.find((l) => l.lid === "body");
    expect(slot?.style.left).toBe(`${body?.x}px`);
    expect(slot?.style.top).toBe(`${body?.y}px`);
  });

  it("gives an Image node a drop target and a Drawing node a pad", async () => {
    const image = component("image");
    const drawing = component("drawing");
    rememberComponents([image, drawing]);
    const first = await mount(newInstance(image, { x: 0, y: 0 }, []));
    expect(first.box.querySelector(".node-slot--drop")).not.toBeNull();
    root?.unmount();
    host?.remove();
    const second = await mount(newInstance(drawing, { x: 0, y: 0 }, []));
    expect(second.box.querySelector(".node-slot--sketch")).not.toBeNull();
  });

  it("does nothing for a component that is not a node", async () => {
    const plain = { ...component("note"), placement: {} };
    plain.id = "00000000-0000-4000-8000-0000000000bb";
    rememberComponents([plain]);
    const { box } = await mount(newInstance(plain, { x: 0, y: 0 }, []));
    expect(box.querySelector(".node-slot")).toBeNull();
  });
});
