import { randomUUID } from "node:crypto";
import { containedBy } from "../../config/graph.js";
import { itemComponent, itemWords } from "../../config/itemWords.js";
import { rowToItemDto } from "./boardDto.js";
import { parseIncomingItem } from "./boardItemParse.js";
import { loadItems, replaceItemsQueries } from "./boardItemsStore.js";
import type { BoardItemDto } from "./boards.js";
import { type McpTool, ToolError } from "./mcp.js";
import type { ToolCtx } from "./mcpTools.js";

/**
 * The canvas as tools, run on the server: read a board, add frames, text,
 * notes and pictures, change words, move and remove things. Shared by the MCP
 * and by agents that do tasks (agentTask.ts), so both can build on a board
 * the way the editor does.
 *
 * Every change checks the items it touches as the editor's own save does
 * (parseIncomingItem) and writes only those, in one transaction, marking the
 * board changed. An editor
 * open on the board is then told it changed elsewhere before it saves over it.
 */

type Sql = ToolCtx["sql"];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HTTPS = /^https:\/\//i;
export const board = {
  description: "The board's id (from list_boards)",
  type: "string",
};
export const box = {
  height: { type: "number" },
  width: { type: "number" },
  x: { description: "Left edge, in canvas units", type: "number" },
  y: { description: "Top edge, in canvas units", type: "number" },
};

export const boardIdOf = (args: Record<string, unknown>): string => {
  const id = String(args.board ?? "");
  if (!UUID.test(id)) {
    throw new ToolError("Give the board's id, from list_boards");
  }
  return id;
};

export const num = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

export const words = (value: unknown, what: string): string => {
  if (typeof value !== "string") {
    throw new ToolError(`${what} is required`);
  }
  return value.slice(0, 2000);
};

export const read = async (
  sql: Sql,
  boardId: string
): Promise<BoardItemDto[]> => {
  const [found] = (await sql`
    SELECT id FROM boards WHERE id = ${boardId} LIMIT 1
  `) as { id: string }[];
  if (!found) {
    throw new ToolError("There is no board with that id");
  }
  return (await loadItems(sql, boardId)).map((row) => rowToItemDto(row));
};

/**
 * Writes only what a tool changed: the items it added or altered, and the
 * ids it removed. Never the whole board: two calls at once (an agent adds a
 * note and a headline together) each wrote back the board they had read, and
 * the later one wiped out the earlier one's item.
 */
export const write = async (
  sql: Sql,
  boardId: string,
  changed: BoardItemDto[],
  removed: string[] = []
) => {
  const parsed = changed.map((item) => parseIncomingItem(item));
  if (parsed.some((item) => item === null)) {
    throw new ToolError("That would make an item the board can't hold");
  }
  const kept = parsed.filter((item) => item !== null);
  // The second statement is the upsert alone; the first would delete every
  // item not in this list.
  const upsert = kept.length
    ? [replaceItemsQueries(sql, boardId, kept)[1]].filter(
        (q) => q !== undefined
      )
    : [];
  await sql.transaction([
    ...upsert,
    ...(removed.length
      ? [
          sql`DELETE FROM board_items
              WHERE board_id = ${boardId} AND id = ANY(${removed}::uuid[])`,
        ]
      : []),
    sql`UPDATE boards SET updated_at = now() WHERE id = ${boardId}`,
  ]);
};

/** An item as the editor would save it, or a clear error. */
const checked = (item: BoardItemDto) => {
  if (parseIncomingItem(item) === null) {
    throw new ToolError("That would make an item the board can't hold");
  }
};

/**
 * Changes only the named columns of items, never the whole row. `write`
 * saves every column as the tool read it, so a call that changes words could
 * put back a box that was moved meanwhile. These touch nothing else.
 */
export const writeText = async (
  sql: Sql,
  boardId: string,
  item: BoardItemDto,
  body: string
) => {
  checked({ ...item, body });
  await sql.transaction([
    sql`UPDATE board_items SET body = ${body}
        WHERE board_id = ${boardId} AND id = ${item.id}`,
    sql`UPDATE boards SET updated_at = now() WHERE id = ${boardId}`,
  ]);
};

export const writeBoxes = async (
  sql: Sql,
  boardId: string,
  boxes: Pick<BoardItemDto, "height" | "id" | "width" | "x" | "y">[]
) => {
  if (boxes.length === 0) {
    return;
  }
  await sql.transaction([
    sql`UPDATE board_items b
        SET x = r.x, y = r.y, width = r.width, height = r.height
        FROM jsonb_to_recordset(${JSON.stringify(boxes)}::jsonb) AS r(
          id uuid, x double precision, y double precision,
          width double precision, height double precision
        )
        WHERE b.board_id = ${boardId} AND b.id = r.id`,
    sql`UPDATE boards SET updated_at = now() WHERE id = ${boardId}`,
  ]);
};

/**
 * Saves a page frame's design only if it is still the one that was read.
 * Answers false when another call changed it first, so the caller reads
 * again and redoes its change rather than writing over that one.
 */
export const writePageIf = async (
  sql: Sql,
  boardId: string,
  frame: BoardItemDto,
  before: unknown,
  after: unknown
): Promise<boolean> => {
  checked({ ...frame, config: { ...(frame.config ?? {}), pageDesign: after } });
  const saved = (await sql`
    UPDATE board_items
    SET config = jsonb_set(coalesce(config, '{}'::jsonb), '{pageDesign}',
                           ${JSON.stringify(after)}::jsonb)
    WHERE board_id = ${boardId} AND id = ${frame.id}
      AND config->'pageDesign' = ${JSON.stringify(before)}::jsonb
    RETURNING id
  `) as unknown[];
  if (saved.length === 0) {
    return false;
  }
  await sql`UPDATE boards SET updated_at = now() WHERE id = ${boardId}`;
  return true;
};

const topZ = (items: BoardItemDto[]) =>
  items.reduce((max, item) => Math.max(max, item.z), 0) + 1;

/** A new item, as the editor makes one: its own id, on top of the rest. */
export const added = (
  items: BoardItemDto[],
  item: Partial<BoardItemDto> & Pick<BoardItemDto, "kind">
): BoardItemDto => ({
  body: null,
  config: null,
  creditName: null,
  creditUrl: null,
  fontSize: null,
  height: 240,
  id: randomUUID(),
  imageUrl: null,
  nodeType: null,
  photoId: null,
  recipeUseId: null,
  result: null,
  rotation: 0,
  runError: null,
  runState: null,
  textStyle: null,
  thumbUrl: null,
  width: 320,
  x: 0,
  y: 0,
  z: topZ(items),
  ...item,
});

const geometry = (args: Record<string, unknown>, w: number, h: number) => ({
  height: Math.max(1, Math.round(num(args.height, h))),
  width: Math.max(1, Math.round(num(args.width, w))),
  x: Math.round(num(args.x, 0)),
  y: Math.round(num(args.y, 0)),
});

/** Adds one item to a board and answers its id. */
const addItem = async (
  sql: Sql,
  args: Record<string, unknown>,
  make: (items: BoardItemDto[]) => BoardItemDto
) => {
  const boardId = boardIdOf(args);
  const items = await read(sql, boardId);
  const item = make(items);
  await write(sql, boardId, [item]);
  return { id: item.id };
};

const listBoards: McpTool<ToolCtx> = {
  description:
    "Every board (canvas): its id, title, address and how many items it holds, newest first.",
  inputSchema: { properties: {}, type: "object" },
  name: "list_boards",
  run: async (_args, { sql }) =>
    sql`
      SELECT b.id, b.title, b.slug, b.updated_at, count(i.id)::int AS items
      FROM boards b LEFT JOIN board_items i ON i.board_id = b.id
      GROUP BY b.id ORDER BY b.updated_at DESC LIMIT 100
    `,
};

/** Words typed into a component's fields count as its words (itemWords). */
export const wordsOf = (item: BoardItemDto) => itemWords(item, 1200);
export const componentOf = (item: BoardItemDto) => itemComponent(item);

const readBoard: McpTool<ToolCtx> = {
  description:
    "Read a board: every item (id, kind, node type, the component it is when it is one, such as a Note node, box, words, picture, the frame it sits in) and the wires between them. Words include what is typed into a component's fields. Read it before changing anything, and again after a big change.",
  inputSchema: { properties: { board }, required: ["board"], type: "object" },
  name: "read_board",
  run: async (args, { sql }) => {
    const boardId = boardIdOf(args);
    const items = await read(sql, boardId);
    const frames = items.filter((item) => item.kind === "frame");
    const frameOf = new Map<string, string>();
    for (const frame of frames) {
      for (const inside of containedBy(frame, items)) {
        frameOf.set(inside.id, frame.id);
      }
    }
    const wires = await sql`
      SELECT source_item_id AS "from", source_port AS "fromPort",
             target_item_id AS "to", target_port AS "toPort"
      FROM board_wires WHERE board_id = ${boardId}
    `;
    return {
      items: items.map((item) => ({
        component: componentOf(item),
        frame: frameOf.get(item.id) ?? null,
        height: Math.round(item.height),
        id: item.id,
        kind: item.kind,
        nodeType: item.nodeType,
        picture: item.imageUrl,
        text: wordsOf(item),
        width: Math.round(item.width),
        x: Math.round(item.x),
        y: Math.round(item.y),
      })),
      wires,
    };
  },
};

const addFrame: McpTool<ToolCtx> = {
  description:
    "Add a frame: a titled area that groups what sits inside it (an item belongs to a frame when its centre is inside).",
  inputSchema: {
    properties: { board, ...box, title: { type: "string" } },
    required: ["board", "width", "height"],
    type: "object",
  },
  name: "add_frame",
  run: async (args, { sql }) =>
    addItem(sql, args, (items) =>
      added(items, {
        body: typeof args.title === "string" ? args.title.slice(0, 200) : "",
        kind: "frame",
        ...geometry(args, 800, 600),
        // Frames sit under what they hold.
        z: Math.min(0, ...items.map((item) => item.z)) - 1,
      })
    ),
  writes: true,
};

const addText: McpTool<ToolCtx> = {
  description:
    "Add words to a board: a text item (type, set in the brand's fonts) or a note (a sticky note for comments and ideas).",
  inputSchema: {
    properties: {
      board,
      ...box,
      fontSize: { type: "number" },
      note: { description: "A sticky note, not type", type: "boolean" },
      text: { type: "string" },
    },
    required: ["board", "text"],
    type: "object",
  },
  name: "add_text",
  run: async (args, { sql }) =>
    addItem(sql, args, (items) =>
      added(items, {
        body: words(args.text, "The words"),
        fontSize: args.note === true ? null : num(args.fontSize, 32),
        kind: args.note === true ? "note" : "text",
        ...geometry(args, 320, args.note === true ? 200 : 80),
      })
    ),
  writes: true,
};

const placeImage: McpTool<ToolCtx> = {
  description:
    "Place a picture on a board from its https address (a Library file's url works).",
  inputSchema: {
    properties: { board, ...box, url: { type: "string" } },
    required: ["board", "url"],
    type: "object",
  },
  name: "place_image",
  run: async (args, { sql }) => {
    const url = String(args.url ?? "");
    if (!HTTPS.test(url)) {
      throw new ToolError("Give the picture's https address");
    }
    return await addItem(sql, args, (items) =>
      added(items, {
        imageUrl: url,
        kind: "reference",
        thumbUrl: url,
        ...geometry(args, 480, 480),
      })
    );
  },
  writes: true,
};

const setText: McpTool<ToolCtx> = {
  description: "Change the words of a text item, a note or a frame's title.",
  inputSchema: {
    properties: { board, itemId: { type: "string" }, text: { type: "string" } },
    required: ["board", "itemId", "text"],
    type: "object",
  },
  name: "set_text",
  run: async (args, { sql }) => {
    const boardId = boardIdOf(args);
    const items = await read(sql, boardId);
    const item = items.find((i) => i.id === args.itemId);
    if (!(item && ["text", "note", "frame"].includes(item.kind))) {
      throw new ToolError("That isn't a text item, note or frame on the board");
    }
    const text = words(args.text, "The words");
    await writeText(sql, boardId, item, text);
    return { id: item.id };
  },
  writes: true,
};

const moveItems: McpTool<ToolCtx> = {
  description:
    "Move or resize items. A frame moves with everything inside it unless withContents is false.",
  inputSchema: {
    properties: {
      board,
      moves: {
        items: {
          properties: { itemId: { type: "string" }, ...box },
          required: ["itemId"],
          type: "object",
        },
        type: "array",
      },
      withContents: { type: "boolean" },
    },
    required: ["board", "moves"],
    type: "object",
  },
  name: "move_items",
  run: async (args, { sql }) => {
    const boardId = boardIdOf(args);
    const items = await read(sql, boardId);
    const moves = Array.isArray(args.moves) ? args.moves : [];
    const shift = new Map<string, Partial<BoardItemDto>>();
    const carried = new Map<string, Partial<BoardItemDto>>();
    for (const raw of moves) {
      const move = (raw ?? {}) as Record<string, unknown>;
      const item = items.find((i) => i.id === move.itemId);
      if (!item) {
        throw new ToolError(`There is no item ${String(move.itemId)}`);
      }
      const x = Math.round(num(move.x, item.x));
      const y = Math.round(num(move.y, item.y));
      if (item.kind === "frame" && args.withContents !== false) {
        for (const inside of containedBy(item, items)) {
          carried.set(inside.id, {
            x: inside.x + x - item.x,
            y: inside.y + y - item.y,
          });
        }
      }
      shift.set(item.id, {
        height: Math.max(1, Math.round(num(move.height, item.height))),
        width: Math.max(1, Math.round(num(move.width, item.width))),
        x,
        y,
      });
    }
    // An item's own move wins over the shift of the frame it sits in, in
    // whichever order the moves were given.
    for (const [id, moved] of carried) {
      if (!shift.has(id)) {
        shift.set(id, moved);
      }
    }
    const boxes = items
      .filter((i) => shift.has(i.id))
      .map((i) => ({ ...i, ...shift.get(i.id) }));
    for (const item of boxes) {
      checked(item);
    }
    await writeBoxes(
      sql,
      boardId,
      boxes.map(({ height, id, width, x, y }) => ({ height, id, width, x, y }))
    );
    return { moved: shift.size };
  },
  writes: true,
};

const deleteItems: McpTool<ToolCtx> = {
  description:
    "Remove items from a board, with their wires. Remove only what you were asked to, or what you made.",
  inputSchema: {
    properties: {
      board,
      itemIds: { items: { type: "string" }, type: "array" },
    },
    required: ["board", "itemIds"],
    type: "object",
  },
  name: "delete_items",
  run: async (args, { sql }) => {
    const boardId = boardIdOf(args);
    const items = await read(sql, boardId);
    const gone = new Set(
      (Array.isArray(args.itemIds) ? args.itemIds : []).map(String)
    );
    const removed = items.filter((item) => gone.has(item.id)).map((i) => i.id);
    await write(sql, boardId, [], removed);
    return { removed: removed.length };
  },
  writes: true,
};

export const BOARD_TOOLS: McpTool<ToolCtx>[] = [
  listBoards,
  readBoard,
  addFrame,
  addText,
  placeImage,
  setText,
  moveItems,
  deleteItems,
];
