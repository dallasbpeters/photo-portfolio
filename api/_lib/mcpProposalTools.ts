import {
  MAX_CLIENT_NAME,
  MAX_PROPOSAL_TITLE,
  type ProposalDoc,
  sanitizeProposalDoc,
} from "../../config/proposal.js";
import type { getSql } from "./db.js";
import { sanitizeText } from "./httpUrl.js";
import { type McpTool, ToolError } from "./mcp.js";
import { notify } from "./notify.js";
import { cleanEmail, PROPOSAL_SELECT, type ProposalRow } from "./proposals.js";

/**
 * Editing a proposal from Claude.
 *
 * Only the words and prices change here. Publishing, sending and clearing an
 * acceptance stay in the admin, because those reach the client. A proposal
 * the client has already accepted is refused: changing it would change what
 * they agreed to after they agreed to it.
 *
 * Everything goes through `sanitizeProposalDoc`, the same gate the admin's
 * save uses, so a tool call can't store anything the editor could not.
 */

type Sql = ReturnType<typeof getSql>;
interface Ctx {
  sql: Sql;
}

type Item = Record<string, unknown>;

const isItem = (v: unknown): v is Item =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * A list as given, each item laid over the existing item it names.
 *
 * An item is matched by `id`, else by its place in the list, so "change the
 * price of the second option" keeps that option's id, its rich text, and any
 * field the call left out. The given list is the whole new list: an item left
 * out is removed.
 */
export const mergeList = (current: Item[], next: unknown): Item[] | null => {
  if (!Array.isArray(next)) {
    return null;
  }
  const byId = new Map(current.map((c) => [String(c.id), c]));
  return next.filter(isItem).map((item, i) => {
    const base =
      (typeof item.id === "string" ? byId.get(item.id) : undefined) ??
      current[i] ??
      {};
    return { ...base, ...item, id: base.id ?? item.id };
  });
};

const TEXT_FIELDS = ["summary", "intro", "closing", "validUntil"] as const;

const LIST_FIELDS: Record<string, keyof ProposalDoc> = {
  addOns: "addOns",
  options: "packages",
  process: "process",
  sections: "sections",
  terms: "terms",
};

/** The stored document with the call's changes laid over it. */
export const editedDoc = (stored: unknown, args: Item): ProposalDoc => {
  const doc = sanitizeProposalDoc(stored);
  const raw: Item = { ...doc };
  for (const field of TEXT_FIELDS) {
    if (typeof args[field] === "string") {
      raw[field] = args[field];
    }
  }
  for (const [arg, field] of Object.entries(LIST_FIELDS)) {
    if (field === "terms") {
      if (Array.isArray(args.terms)) {
        raw.terms = args.terms;
      }
      continue;
    }
    const merged = mergeList(doc[field] as unknown as Item[], args[arg]);
    if (merged) {
      raw[field] = merged;
    }
  }
  return sanitizeProposalDoc(raw);
};

const listOf = (item: Item) => ({ items: item, type: "array" });
const text = { type: "string" };
const idField = {
  description: "From get_proposal. Leave out to match by position.",
  type: "string",
};

const updateProposal: McpTool<Ctx> = {
  description:
    "Edit a proposal's words and prices. Give only what changes. A list you give (sections, options, addOns, process, terms) becomes the whole new list: each item keeps the fields you leave out, matched by id or else by position, and an item you leave out is removed. Text is plain: blank lines split paragraphs, lines starting with '- ' make a list. Nothing is sent or published, and an accepted proposal can't be edited.",
  inputSchema: {
    properties: {
      addOns: listOf({
        properties: { id: idField, name: text, price: text },
        type: "object",
      }),
      clientEmail: text,
      clientName: text,
      closing: text,
      intro: text,
      options: listOf({
        properties: {
          bestFor: text,
          id: idField,
          includes: listOf(text),
          name: text,
          payment: text,
          price: { description: 'Display text: "$2,500"', type: "string" },
          priceNote: text,
          recommended: { type: "boolean" },
          revisions: text,
          timeline: text,
        },
        type: "object",
      }),
      process: listOf({
        properties: { body: text, id: idField, title: text },
        type: "object",
      }),
      sections: listOf({
        properties: { body: text, heading: text, id: idField },
        type: "object",
      }),
      slug: { description: "From list_proposals", type: "string" },
      summary: text,
      terms: listOf(text),
      title: text,
      validUntil: {
        description: "YYYY-MM-DD, or empty for no expiry",
        type: "string",
      },
    },
    required: ["slug"],
    type: "object",
  },
  name: "update_proposal",
  run: async (args, { sql }) => {
    const slug =
      typeof args.slug === "string" ? args.slug.trim().toLowerCase() : "";
    const [row] = (await sql`
      SELECT ${sql.unsafe(PROPOSAL_SELECT)} WHERE p.slug = ${slug}
    `) as ProposalRow[];
    if (!row) {
      throw new ToolError(`No proposal with the slug "${slug}".`);
    }
    if (row.accepted_at) {
      throw new ToolError(
        "The client has accepted this proposal, so it can't be changed. Clear the acceptance in the admin first if it really must change."
      );
    }
    const title =
      typeof args.title === "string"
        ? sanitizeText(args.title).slice(0, MAX_PROPOSAL_TITLE)
        : row.title;
    if (!title) {
      throw new ToolError("A proposal needs a title.");
    }
    const clientName =
      typeof args.clientName === "string"
        ? sanitizeText(args.clientName).slice(0, MAX_CLIENT_NAME)
        : row.client_name;
    const clientEmail =
      args.clientEmail === undefined
        ? (row.client_email ?? null)
        : cleanEmail(args.clientEmail);
    const doc = editedDoc(row.doc, args);

    await sql`
      UPDATE proposals SET
        title = ${title},
        client_name = ${clientName},
        client_email = ${clientEmail},
        doc = ${JSON.stringify(doc)}::jsonb,
        updated_at = now()
      WHERE id = ${row.id}
    `;
    await notify(sql, {
      email: false,
      kind: "proposal.edited",
      subjectId: row.id,
      subjectType: "proposal",
      title: `Proposal edited by Claude: ${title}`,
      url: `/admin/proposals/${row.slug}`,
    });
    return {
      next: "Read it back with get_proposal. Publish and send it from the admin.",
      saved: true,
      slug: row.slug,
      status: row.status,
    };
  },
  writes: true,
};

export const PROPOSAL_TOOLS: McpTool<Ctx>[] = [updateProposal];
