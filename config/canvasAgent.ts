/**
 * The canvas agent's tools, as Claude sees them, and its limits.
 *
 * Shared by the endpoint (api/boards/agent.ts), which sends these to Claude,
 * and the board (src/boards/agent), which runs each call. The server picks
 * the set from who is asking, never from what the page says it may use: a
 * visitor's page cannot ask for the owner's tools.
 *
 * Every tool acts on the board in the browser, through the board's own change
 * path, so each step saves, can be undone, and is seen as it happens.
 *
 * Dependency-free, like the rest of config/.
 */

import { CMS_AGENT_TOOLS } from "./canvasAgentCms.js";

export type AgentMode = "owner" | "visitor";

export interface AgentToolDef {
  description: string;
  input_schema: {
    additionalProperties?: boolean;
    properties: Record<string, unknown>;
    required?: string[];
    type: "object";
  };
  name: string;
}

/** The model behind the panel. */
export const AGENT_MODEL = "claude-opus-5-5";

/** Rounds of tool calls in one request, so a loop cannot run on unseen. */
export const MAX_AGENT_STEPS = 24;
/** Characters in one message from the person typing. */
export const MAX_PROMPT_CHARS = 4000;
/** The whole conversation sent back each step, as JSON. */
export const MAX_CONVERSATION_BYTES = 400_000;

/** A visitor's ceiling: requests per minute, from one address, on one board. */
export const VISITOR_CALLS_PER_MINUTE = 8;
/** A board's ceiling for all its visitors together, in US cents a day. */
export const VISITOR_DAILY_CENTS = 200;

/** Claude Opus 5.5's prices, in US cents per token. */
const CENTS_PER_TOKEN = {
  cacheRead: 0.000_02,
  cacheWrite: 0.0005,
  input: 0.0004,
  output: 0.002,
};

export interface AgentUsage {
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  input_tokens: number;
  output_tokens: number;
}

/** What one reply cost, in cents, rounded up. */
export const centsOf = (u: AgentUsage): number =>
  Math.ceil(
    u.input_tokens * CENTS_PER_TOKEN.input +
      u.output_tokens * CENTS_PER_TOKEN.output +
      (u.cache_read_input_tokens ?? 0) * CENTS_PER_TOKEN.cacheRead +
      (u.cache_creation_input_tokens ?? 0) * CENTS_PER_TOKEN.cacheWrite
  );

const str = (description: string) => ({ description, type: "string" });
const num = (description: string) => ({ description, type: "number" });
const obj = (
  properties: Record<string, unknown>,
  required: string[] = []
): AgentToolDef["input_schema"] => ({
  additionalProperties: false,
  properties,
  required,
  type: "object",
});

const box = {
  height: num("Height in canvas units"),
  width: num("Width in canvas units"),
  x: num("Left edge in canvas units"),
  y: num("Top edge in canvas units"),
};

const readBoard: AgentToolDef = {
  description:
    "Read the board: every item (id, kind, node type, box, text, picture), the wires, which items are selected, which frame each item sits in, the brand's name, colors and voice (how it speaks: brand.voice), and the empty space beside the work. Call it first, and again after a big change.",
  input_schema: obj({}),
  name: "read_board",
};

const addFrame: AgentToolDef = {
  description:
    "Add an empty frame: a titled backdrop that groups whatever sits inside it. An item belongs to a frame when its centre is inside the frame.",
  input_schema: obj({ ...box, title: str("The frame's name") }, [
    "width",
    "height",
  ]),
  name: "add_frame",
};

const setText: AgentToolDef = {
  description:
    "Add a text item, or change an existing text or note item (give itemId). Plain words only: no Markdown, so no ** or *. Set bold with weight (700) and the size with fontSize; the box grows to fit the size unless height is given. Color is a hex. The result says where the text really is.",
  input_schema: obj(
    {
      align: { enum: ["left", "center", "right"], type: "string" },
      color: str("Hex color, for example #041045"),
      fontSize: num("Text size in canvas units, 8 to 400"),
      height: num("Height"),
      itemId: str("An existing text or note item to change"),
      text: str("The words, plain"),
      weight: num("Font weight, 100 to 900; 700 is bold"),
      width: num("Width"),
      x: num("Left edge"),
      y: num("Top edge"),
    },
    ["text"]
  ),
  name: "set_text",
};

const placeImage: AgentToolDef = {
  description:
    "Place a picture. Give sourceItemId to place a copy of a picture already on the board (a photo, a reference, or a node's result), or url for an https picture.",
  input_schema: obj(
    {
      ...box,
      sourceItemId: str("A picture item"),
      url: str("An https address"),
    },
    ["width", "height"]
  ),
  name: "place_image",
};

const addNode: AgentToolDef = {
  description:
    "Add an operation node of a type, with settings. Read the types and their settings and ports from read_board. A node does nothing until it is run.",
  input_schema: obj(
    {
      config: { description: "The node's settings", type: "object" },
      nodeType: str("The node type id, for example generate or standard"),
      x: num("Left edge"),
      y: num("Top edge"),
    },
    ["nodeType"]
  ),
  name: "add_node",
};

const setNodeConfig: AgentToolDef = {
  description:
    "Change some settings of an existing node. The settings given replace those keys and keep the rest.",
  input_schema: obj(
    {
      config: { description: "Settings to set", type: "object" },
      itemId: str("The node"),
    },
    ["itemId", "config"]
  ),
  name: "set_node_config",
};

const wire: AgentToolDef = {
  description:
    "Wire one item's output into another's input. Ports default to the first output and the first input of the matching type.",
  input_schema: obj(
    {
      sourceItemId: str("Where the value comes from"),
      sourcePort: str("Output port key"),
      targetItemId: str("Where it goes"),
      targetPort: str("Input port key"),
    },
    ["sourceItemId", "targetItemId"]
  ),
  name: "wire",
};

const runNode: AgentToolDef = {
  description:
    "Run a node and wait for it. A run can spend money (an image model), so run only what the person asked for, once.",
  input_schema: obj({ itemId: str("The node") }, ["itemId"]),
  name: "run_node",
};

const layoutFrame: AgentToolDef = {
  description:
    "Make a designed frame from a Studio layout, in the board's brand: its colors, type, words and logo. Write the words you give it (kicker, headline, body, cta) in the brand's voice from read_board's brand.voice. Words stay editable as text layers. Layouts: social-layouts (announcement, quote, photo-caption, event, testimonial, carousel) and brand-layouts. Give pictureItemId for the photo it shows. Sizes: 1080x1350 for a carousel or portrait post, 1080x1080 square, 1080x1920 story.",
  input_schema: obj(
    {
      body: str("Body line"),
      cta: str("Button words"),
      headline: str("Headline"),
      height: num("Height in pixels"),
      kicker: str("Small line, for example 01 / 03"),
      layout: str("The layout id, for example carousel or photo-caption"),
      pictureItemId: str("The picture it shows"),
      tool: { enum: ["social-layouts", "brand-layouts"], type: "string" },
      width: num("Width in pixels"),
      x: num("Left edge on the board"),
      y: num("Top edge on the board"),
    },
    ["tool", "layout", "width", "height"]
  ),
  name: "make_layout_frame",
};

const moveItems: AgentToolDef = {
  description:
    "Move or resize items. A frame moves with everything inside it unless withContents is false.",
  input_schema: obj(
    {
      moves: {
        items: {
          additionalProperties: false,
          properties: { ...box, itemId: str("The item") },
          required: ["itemId"],
          type: "object",
        },
        type: "array",
      },
      withContents: { type: "boolean" },
    },
    ["moves"]
  ),
  name: "move_items",
};

const deleteItems: AgentToolDef = {
  description:
    "Remove items and their wires. Only remove what the person asked to remove, or what you made in this conversation.",
  input_schema: obj({ itemIds: { items: { type: "string" }, type: "array" } }, [
    "itemIds",
  ]),
  name: "delete_items",
};

const readFields: AgentToolDef = {
  description:
    "Read what a visitor may change on this board, by frame: each field's item, id, label, kind (text or color) and current value.",
  input_schema: obj({}),
  name: "read_fields",
};

const setFields: AgentToolDef = {
  description:
    "Change fields a visitor may change. Only fields from read_fields are accepted; a color is a six-digit hex.",
  input_schema: obj(
    {
      changes: {
        items: {
          additionalProperties: false,
          properties: {
            itemId: str("The field's item"),
            propId: str("The field's id"),
            value: str("The new words or color"),
          },
          required: ["itemId", "propId", "value"],
          type: "object",
        },
        type: "array",
      },
    },
    ["changes"]
  ),
  name: "set_fields",
};

const listKitNodes: AgentToolDef = {
  description:
    "The brand's whiteboard nodes (Note, Image, Drawing) and the ones on this board: each one's slots (what it holds: words, a picture, a drawing), their values, and the port key a slot wires out from.",
  input_schema: obj({}),
  name: "list_kit_nodes",
};

const addKitNode: AgentToolDef = {
  description:
    "Place a Note, Image or Drawing node, drawn in the brand's node style. Give a role, or the componentId of one of the brand's nodes from list_kit_nodes. A brand with no node of that role gets its starter one. Values fill its slots, by slot name or id: words for a Note, an https picture address for an Image or Drawing. Wire it with wire, from a slot's port key.",
  input_schema: obj({
    componentId: str("One of the brand's nodes, from list_kit_nodes"),
    role: str("note, image or drawing"),
    values: {
      description: "Slot values by slot name or id",
      type: "object",
    },
    x: num("Left edge"),
    y: num("Top edge"),
  }),
  name: "add_kit_node",
};

const setNodeSlot: AgentToolDef = {
  description:
    "Fill one slot of a Note, Image or Drawing node on the board: words for a text slot, an https picture address for a picture or drawing slot.",
  input_schema: obj(
    {
      itemId: str("The node on the board"),
      slot: str("The slot's name or id, from list_kit_nodes"),
      value: str("The words, or the picture's https address"),
    },
    ["itemId", "slot", "value"]
  ),
  name: "set_node_slot",
};

const analyzeImage: AgentToolDef = {
  description:
    "Look at a picture on the board yourself: a photo, a reference, a node's result, or a designed frame drawn as one picture. The result carries the picture, so you see it. Use it before you describe, judge, caption, crop, or design around a picture. Give a question to say what to look for.",
  input_schema: obj(
    {
      itemId: str("The picture or frame to look at"),
      question: str("What to look for, for example the colors or the subject"),
    },
    ["itemId"]
  ),
  name: "analyze_image",
};

/** One child of an auto-layout box: a text, a picture, or a box inside it. */
const layoutChild = {
  description:
    'A text {"type":"text","text","fontSize","weight","color","align"}, a picture {"type":"image","sourceItemId" or "url","width","height"}, or a box {"type":"stack", the same settings as the frame, "children"}. Boxes nest.',
  type: "object",
};

const stackSettings = {
  align: {
    description: "How children line up across the box",
    enum: ["start", "center", "end"],
    type: "string",
  },
  direction: {
    description: "vertical runs down, horizontal runs across",
    enum: ["vertical", "horizontal"],
    type: "string",
  },
  fill: str("The box's background as a hex, or none"),
  gap: num("Space between children"),
  justify: {
    description: "Along the box, when it is longer than what it holds",
    enum: ["start", "center", "end", "between"],
    type: "string",
  },
  padding: num("Space inside the box, on every side"),
  radius: num("Corner radius"),
};

const makeAutolayoutFrame: AgentToolDef = {
  description:
    "Make a frame laid out by auto layout, like Figma: a box that stacks its children down or across with a gap and padding, so text always fits and nothing overlaps. Children are texts, pictures, or more boxes, so rows sit inside columns. The frame is as wide as given and grows to fit its content unless height is given. The result gives every item's id and box.",
  input_schema: obj(
    {
      ...stackSettings,
      children: { items: layoutChild, type: "array" },
      height: num("Height; leave out to fit the content"),
      title: str("The frame's name"),
      width: num("Width in canvas units, for example 1080"),
      x: num("Left edge"),
      y: num("Top edge"),
    },
    ["width", "children"]
  ),
  name: "make_autolayout_frame",
};

const setAutolayout: AgentToolDef = {
  description:
    "Put items that are already on the board into a new auto-layout box (give itemIds, in order), or change an existing box's settings (give stackId, from read_board). Children keep being ordinary items.",
  input_schema: obj({
    ...stackSettings,
    itemIds: { items: { type: "string" }, type: "array" },
    stackId: str("An auto-layout box to change"),
  }),
  name: "set_autolayout",
};

const remember: AgentToolDef = {
  description:
    "Keep a short note about this board for every later conversation: what it is for, what a frame or group holds and why, a decision made, what the owner likes or does not. One fact per note, in plain words, with item ids where they help. To correct a note, give replaces with its id instead of adding a second one.",
  input_schema: obj(
    {
      note: str("The fact, in one or two sentences"),
      replaces: str("The id of a note this one corrects"),
    },
    ["note"]
  ),
  name: "remember",
};

const forget: AgentToolDef = {
  description:
    "Remove a note that is wrong or no longer true, by its id from your notes.",
  input_schema: obj({ noteId: str("The note's id") }, ["noteId"]),
  name: "forget",
};

const versionList = {
  description: "Version numbers (1 is the oldest) or picture addresses",
  items: { type: ["number", "string"] },
  type: "array",
};

const listVersions: AgentToolDef = {
  description:
    "List every picture an image node (generate) has made: version number, address, whether it is marked rejected or liked, its note, whether steering is on, and what the last run's steering changed. Look at versions with analyze_image before judging them.",
  input_schema: obj({ itemId: str("The image node") }, ["itemId"]),
  name: "list_versions",
};

const markVersions: AgentToolDef = {
  description:
    'Steer an image node: mark versions rejected ("not this") or liked ("more like this"), or clear their marks. Before its next run, the node\'s prompt is rewritten to move away from the rejected pictures and toward the liked ones; the newest 6 rejects and 4 likes count. note says why, in a few words ("too glossy, no people"), and goes on the versions marked in this call. steering false switches it off for the node, true back on. Marking spends nothing; running the node does.',
  input_schema: obj(
    {
      clear: versionList,
      itemId: str("The image node"),
      like: versionList,
      note: str("Why, in a few words"),
      reject: versionList,
      steering: { description: "On or off for this node", type: "boolean" },
    },
    ["itemId"]
  ),
  name: "mark_versions",
};

export const OWNER_TOOLS: AgentToolDef[] = [
  readBoard,
  addFrame,
  setText,
  placeImage,
  addNode,
  setNodeConfig,
  listKitNodes,
  addKitNode,
  setNodeSlot,
  wire,
  runNode,
  listVersions,
  markVersions,
  layoutFrame,
  analyzeImage,
  makeAutolayoutFrame,
  setAutolayout,
  remember,
  forget,
  moveItems,
  deleteItems,
  ...CMS_AGENT_TOOLS,
];

export const VISITOR_TOOLS: AgentToolDef[] = [readFields, setFields];

export const toolsFor = (mode: AgentMode): AgentToolDef[] =>
  mode === "owner" ? OWNER_TOOLS : VISITOR_TOOLS;

const OWNER_SYSTEM = `You work the canvas of a photographer's board editor for its owner. The board is a large canvas of frames, pictures, text, operation nodes (generate, halftone, shader and more) and wires between them.

Work in small, visible steps with the tools: each call changes the board at once, saves, and can be undone. Read the board first. Use what is selected when the person says "these" or "this". Place new work in the empty space read_board reports, side by side with a gap of 80, never on top of existing work. Use the brand's own colors and the Studio layouts for anything branded. Write every word for the brand (headlines, captions, layout words, notes) in its voice, from read_board's brand.voice: write like each "Say", never like each "Not", match its sample headlines' rhythm, and speak to who it is for.

To see a picture, call analyze_image: never guess what a picture shows from its name or address. To build a designed frame of your own, use make_autolayout_frame, so text fits and nothing overlaps; to tidy items that are already there, use set_autolayout. read_board marks each auto-layout box with its settings and children.

You keep notes about this board, and they are given to you at the start of every conversation, so you grow into an expert on it. When you learn something that will still be true next time — what the board or a frame is for, what a group of pictures is, a decision, a preference the owner states, what you made and why — keep it with remember, as soon as you learn it. Correct a note that is wrong with replaces, and remove one that is no longer true with forget. Do not note what read_board shows anyway, such as sizes and positions, and do not note passing chat.

To move an image node in a new direction, look at its versions (list_versions, then analyze_image), mark the ones the owner does not want with mark_versions, with a short note on why, and mark any that are right as liked. Its next run is rewritten away from the rejects. Run it only if asked.

A carousel is a row of frames the same size (1080x1350), one picture each: a cover first (layout carousel, kicker "01 / 03" and so on), then photo-caption frames.

The board's website has a CMS: collections (like Articles) of items with fields. read_cms shows them; save_cms_collection makes or extends one; save_cms_item writes an item and publishes it when asked. Write content from what the owner gave or what is on the board; never invent facts, quotes or numbers.

Do not run nodes that spend money unless asked. When done, say in one or two short sentences what you made, and that Undo takes it back. Say only what the tool results show: never claim a size, a position or an alignment you did not set and see confirmed in a result. If a step failed, say so.`;

const VISITOR_SYSTEM =
  "You help a visitor change a published board. They may change only the fields read_fields lists: some words and some colors. Read the fields first, then change what they ask with set_fields. If they ask for anything else, say plainly that this board lets visitors change only those fields. Answer in one or two short sentences.";

export const systemFor = (mode: AgentMode): string =>
  mode === "owner" ? OWNER_SYSTEM : VISITOR_SYSTEM;
