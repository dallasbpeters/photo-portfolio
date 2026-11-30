import { describe, expect, it } from "vitest";
import { sanitizeKitDoc } from "../../../../config/brandKit";
import { cleanProps } from "../../../../config/canvasComponentProps";
import type { AgentKitNode } from "../../../../config/componentNodes";
import { AGENT_GAP } from "../../../../src/boards/agent/boardSummary";
import {
  type OwnerToolContext,
  runOwnerTool,
} from "../../../../src/boards/agent/ownerTools";
import { runVisitorTool } from "../../../../src/boards/agent/visitorTools";
import { nodeStarter } from "../../../../src/boards/components/nodeStarters";
import { rememberComponents } from "../../../../src/boards/components/store";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem, BoardWire } from "../../../../src/types";

const item = (over: Partial<BoardItem>): BoardItem => ({
  ...BLANK_ITEM,
  height: 100,
  id: "x",
  kind: "photo",
  width: 100,
  x: 0,
  y: 0,
  z: 1,
  ...over,
});

/** The brand's node components, as the agent panel hands them over. */
const kitList: AgentKitNode[] = [];
const starter = (role: "note" | "image" | "drawing"): AgentKitNode => {
  const draft = nodeStarter(role, sanitizeKitDoc({}));
  const component = {
    ...draft,
    id: `00000000-0000-4000-8000-00000000000${role.length}`,
    kitId: "k",
    props: cleanProps(draft.props),
    updatedAt: "1",
  };
  rememberComponents([component]);
  return component;
};

/** A board held the way the editor holds it: edits land at once. */
const boardOf = (items: BoardItem[], wires: BoardWire[] = []) => {
  const graph = { items, wires };
  const ctx: OwnerToolContext = {
    boardId: "b1",
    brand: { colors: ["#041045"], name: "Test" },
    change: (next) => {
      graph.items = next;
    },
    changeWires: (next) => {
      graph.wires = next;
    },
    kitNodes: () => kitList,
    makeKitNode: (role) => {
      const made = starter(role as "note");
      kitList.push(made);
      return Promise.resolve(made);
    },
    makeLayoutFrame: () => Promise.resolve([]),
    read: () => graph,
    runNode: () => Promise.resolve(),
    selected: () => ["a"],
  };
  return { ctx, graph };
};

const photo = item({
  id: "a",
  imageUrl: "https://example.com/a.jpg",
  photoId: "p1",
  width: 400,
});

describe("the owner's tools", () => {
  it("reads the board with the selection and the empty space", async () => {
    const { ctx } = boardOf([photo]);
    const out = (await runOwnerTool(ctx, "read_board", {})) as {
      emptyAt: { x: number };
      items: { picture?: string }[];
      selected: string[];
    };
    expect(out.selected).toEqual(["a"]);
    expect(out.items[0]?.picture).toBe("https://example.com/a.jpg");
    expect(out.emptyAt.x).toBe(400 + AGENT_GAP * 2);
  });

  it("puts a frame in the empty space, beside the work", async () => {
    const { ctx, graph } = boardOf([photo]);
    const { id } = (await runOwnerTool(ctx, "add_frame", {
      height: 1350,
      title: "Cover",
      width: 1080,
    })) as { id: string };
    const frame = graph.items.find((i) => i.id === id);
    expect(frame).toMatchObject({ body: "Cover", kind: "frame", width: 1080 });
    expect(frame?.x).toBeGreaterThan(photo.x + photo.width);
  });

  it("places a copy of a picture already on the board", async () => {
    const { ctx, graph } = boardOf([photo]);
    await runOwnerTool(ctx, "place_image", {
      height: 200,
      sourceItemId: "a",
      width: 200,
      x: 10,
      y: 20,
    });
    expect(graph.items[1]).toMatchObject({
      imageUrl: "https://example.com/a.jpg",
      kind: "photo",
      photoId: "p1",
      x: 10,
    });
  });

  it("refuses a picture that is not https", async () => {
    const { ctx } = boardOf([photo]);
    await expect(
      runOwnerTool(ctx, "place_image", {
        height: 1,
        url: "javascript:alert(1)",
        width: 1,
      })
    ).rejects.toThrow("https");
  });

  it("changes the words of a text item and refuses a bad color", async () => {
    const { ctx, graph } = boardOf([
      item({ body: "Old", id: "t", kind: "text" }),
    ]);
    await runOwnerTool(ctx, "set_text", { itemId: "t", text: "New" });
    expect(graph.items[0]?.body).toBe("New");
    await expect(
      runOwnerTool(ctx, "set_text", { color: "red", text: "x" })
    ).rejects.toThrow("hex");
  });

  it("makes bold with the weight, never with stars, and fits the box to the size", async () => {
    const { ctx, graph } = boardOf([]);
    const out = (await runOwnerTool(ctx, "set_text", {
      fontSize: 120,
      text: "**Field Notes**",
      width: 1000,
      x: 0,
      y: -200,
    })) as { height: number; weight: number; width: number };
    expect(graph.items[0]?.body).toBe("Field Notes");
    expect(out).toMatchObject({ weight: 700, width: 1000 });
    expect(out.height).toBeGreaterThanOrEqual(120);
  });

  it("moves a frame with what is inside it", async () => {
    const frame = item({ height: 500, id: "f", kind: "frame", width: 500 });
    const inside = item({ id: "in", x: 100, y: 100 });
    const { ctx, graph } = boardOf([frame, inside]);
    await runOwnerTool(ctx, "move_items", {
      moves: [{ itemId: "f", x: 1000, y: 0 }],
    });
    expect(graph.items.find((i) => i.id === "in")?.x).toBe(1100);
  });

  it("wires a picture into a node and removes the wire with the node", async () => {
    const node = item({ id: "n", kind: "op", nodeType: "generate" });
    const { ctx, graph } = boardOf([photo, node]);
    await runOwnerTool(ctx, "wire", { sourceItemId: "a", targetItemId: "n" });
    expect(graph.wires).toHaveLength(1);
    await runOwnerTool(ctx, "delete_items", { itemIds: ["n"] });
    expect(graph.wires).toHaveLength(0);
    expect(graph.items.map((i) => i.id)).toEqual(["a"]);
  });

  it("refuses an unknown node type and an unknown tool", async () => {
    const { ctx } = boardOf([]);
    await expect(
      runOwnerTool(ctx, "add_node", { nodeType: "teleport" })
    ).rejects.toThrow("Unknown node type");
    await expect(runOwnerTool(ctx, "format_disk", {})).rejects.toThrow(
      "no tool"
    );
  });
});

describe("a visitor's tools", () => {
  const openText = item({
    body: "Hello",
    config: { visitorEdit: true },
    id: "t",
    kind: "text",
  });

  it("changes only the fields the board exposes", async () => {
    const saved: unknown[] = [];
    const ctx = {
      read: () => ({ components: [], items: [openText, photo] }),
      save: (changes: unknown[]) => {
        saved.push(...changes);
        return Promise.resolve(changes.length);
      },
    };
    await expect(
      runVisitorTool(ctx, "set_fields", {
        changes: [{ itemId: "a", propId: "text", value: "x" }],
      })
    ).rejects.toThrow("not a field");
    expect(saved).toEqual([]);
    await runVisitorTool(ctx, "set_fields", {
      changes: [{ itemId: "t", propId: "body", value: "Hi there" }],
    });
    expect(saved).toEqual([{ itemId: "t", propId: "body", value: "Hi there" }]);
  });
});

describe("the brand's whiteboard nodes", () => {
  it("places a Note, made from the starter, with its words, and wires it", async () => {
    kitList.length = 0;
    const gen = item({ id: "gen", kind: "op", nodeType: "generate" });
    const { ctx, graph } = boardOf([gen]);
    const placed = (await runOwnerTool(ctx, "add_kit_node", {
      role: "note",
      values: { Text: "a red kite" },
    })) as { itemId: string; slots: { port: string | null }[] };
    expect(kitList).toHaveLength(1);
    const note = graph.items.find((i) => i.id === placed.itemId);
    expect(note?.kind).toBe("component");
    const noteConfig = note?.config as { props: unknown } | undefined;
    expect(noteConfig?.props).toEqual({
      text: "a red kite",
    });
    const port = placed.slots.find((s) => s.port)?.port;
    await runOwnerTool(ctx, "wire", {
      sourceItemId: placed.itemId,
      sourcePort: port,
      targetItemId: "gen",
      targetPort: "prompt",
    });
    expect(graph.wires).toHaveLength(1);
  });

  it("fills a slot by name, and refuses a picture that is not https", async () => {
    kitList.length = 0;
    const { ctx, graph } = boardOf([]);
    const placed = (await runOwnerTool(ctx, "add_kit_node", {
      role: "image",
    })) as { itemId: string };
    await runOwnerTool(ctx, "set_node_slot", {
      itemId: placed.itemId,
      slot: "picture",
      value: "https://example.test/a.png",
    });
    const imageConfig = graph.items[0]?.config as
      | { props?: Record<string, string> }
      | undefined;
    expect(imageConfig?.props?.picture).toBe("https://example.test/a.png");
    await expect(
      runOwnerTool(ctx, "set_node_slot", {
        itemId: placed.itemId,
        slot: "picture",
        value: "file:///etc/passwd",
      })
    ).rejects.toThrow("https");
  });
});
