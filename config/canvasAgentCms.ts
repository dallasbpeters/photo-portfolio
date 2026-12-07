import type { AgentToolDef } from "./canvasAgent.js";
import { CMS_FIELD_TYPES } from "./cmsModel.js";

/**
 * The canvas agent's CMS tools (src/boards/agent/cmsTools.ts runs them):
 * read the board's site collections and items, make or change a collection,
 * and write, publish or delete items. Pages pick the content up as they draw.
 */

const str = (description: string) => ({ description, type: "string" });
const obj = (
  properties: Record<string, unknown>,
  required: string[] = []
): AgentToolDef["input_schema"] => ({
  additionalProperties: false,
  properties,
  required,
  type: "object",
});

const readCms: AgentToolDef = {
  description:
    "Read the site's CMS: each collection (id, name, page path, fields with their ids and types) and its items (id, title, slug, published or draft, and their field values, long ones cut short). Call it before writing content.",
  input_schema: obj({}),
  name: "read_cms",
};

const saveCmsCollection: AgentToolDef = {
  description:
    "Make a CMS collection, or change one (give collectionId): its name, its page path, and fields to add. A field already there (by name) is kept as it is. A reference field points into another collection, given by its id.",
  input_schema: obj(
    {
      collectionId: str("An existing collection to change"),
      fields: {
        description: "Fields to add, in order",
        items: obj(
          {
            name: str("The field's name, like Summary or Cover image"),
            options: {
              description: "For a select field: its choices, in order",
              items: { type: "string" },
              type: "array",
            },
            references: str("For a reference field: the collection's id"),
            type: { enum: [...CMS_FIELD_TYPES], type: "string" },
          },
          ["name", "type"]
        ),
        type: "array",
      },
      name: str("The collection's name, like Articles"),
      slug: str("The page path its items are served under, like articles"),
    },
    []
  ),
  name: "save_cms_collection",
};

const saveCmsItem: AgentToolDef = {
  description:
    "Write a CMS item: a new one in a collection, or change one (give itemId). Values are by field name or id: words for text, plain paragraphs (blank lines between) for rich text, an https address for an image or link, YYYY-MM-DD for a date, a number, true or false for a toggle, a hex for a color, an item's id or title for a reference, and one of its options for a select. Set published to put it on the site; it stays a draft otherwise. Never invent facts, quotes or numbers: write what the owner gave or what is on the board.",
  input_schema: obj(
    {
      collectionId: str("The collection, for a new item"),
      itemId: str("An existing item to change"),
      published: {
        description: "On the site (true) or a draft",
        type: "boolean",
      },
      slug: str("Its page path; made from the title when left out"),
      title: str("The item's title"),
      values: {
        additionalProperties: true,
        description: "Field values by field name or id",
        type: "object",
      },
    },
    []
  ),
  name: "save_cms_item",
};

const deleteCmsItem: AgentToolDef = {
  description: "Delete a CMS item, by its id. Ask the owner first.",
  input_schema: obj({ itemId: str("The item's id") }, ["itemId"]),
  name: "delete_cms_item",
};

export const CMS_AGENT_TOOLS: AgentToolDef[] = [
  readCms,
  saveCmsCollection,
  saveCmsItem,
  deleteCmsItem,
];
