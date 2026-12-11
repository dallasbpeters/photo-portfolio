import { richTextPlainText } from "../../config/proposal.js";
import { isNoteStatus } from "../../config/reviewDecision.js";
import { type McpTool, ToolError } from "./mcp.js";
import type { ToolCtx } from "./mcpTools.js";
import { REVIEW_SELECT, type ReviewRow, rowToReviewDto } from "./reviews.js";

/**
 * One review's notes, for reading in Claude: each screen's numbered notes
 * with what they say, what the client decided on each (Accepted, Not
 * doing), and the comments left on it. list_reviews gives only counts.
 */

const UUID = /^[0-9a-f-]{36}$/i;

const readReview: McpTool<ToolCtx> = {
  description:
    "One review's notes in full, by its id or slug (from list_reviews): each screen's numbered notes with their title, text and kind, the client's decision on each (accepted or not-doing) and who made it, and the comments on each note. Pass decision to keep only notes with that decision.",
  inputSchema: {
    properties: {
      decision: {
        description:
          'Only notes with this decision: "accepted", "not-doing", or "decided" for either.',
        enum: ["accepted", "not-doing", "decided"],
        type: "string",
      },
      review: { description: "The review's id or slug", type: "string" },
    },
    required: ["review"],
    type: "object",
  },
  name: "read_review",
  run: async ({ decision, review }, { sql }) => {
    const key = typeof review === "string" ? review.trim().slice(0, 120) : "";
    if (!key) {
      throw new ToolError("Give a review id or slug.");
    }
    const rows = (await (UUID.test(key)
      ? sql`SELECT ${sql.unsafe(REVIEW_SELECT)} WHERE r.id = ${key}`
      : sql`SELECT ${sql.unsafe(REVIEW_SELECT)} WHERE r.slug = ${key}`)) as ReviewRow[];
    const [row] = rows;
    if (!row) {
      throw new ToolError("No review with that id or slug.");
    }
    const dto = rowToReviewDto(row);
    const keep = (status: string | undefined) =>
      decision === "decided"
        ? Boolean(status)
        : !(isNoteStatus(decision) && status !== decision);
    let number = 0;
    const screens = dto.doc.screens.map((screen) => ({
      notes: screen.pins.flatMap((pin) => {
        number += 1;
        const decided = dto.decisions[pin.id];
        if (!keep(decided?.status)) {
          return [];
        }
        return [
          {
            comments: dto.feedback
              .filter((f) => f.pinId === pin.id)
              .map((f) => ({
                at: f.createdAt,
                by: f.author,
                fromDesigner: f.fromDesigner === true,
                resolved: f.resolved,
                text: f.body,
              })),
            decision: decided
              ? { at: decided.at, by: decided.by, status: decided.status }
              : null,
            id: pin.id,
            kind: pin.kind,
            number,
            text: richTextPlainText(pin.body),
            title: pin.title,
          },
        ];
      }),
      screen: screen.title,
      url: screen.sourceUrl || null,
    }));
    return {
      client: dto.clientName,
      id: dto.id,
      screens: screens.filter((s) => s.notes.length),
      slug: dto.slug,
      title: dto.title,
    };
  },
};

export const REVIEW_TOOLS: McpTool<ToolCtx>[] = [readReview];
