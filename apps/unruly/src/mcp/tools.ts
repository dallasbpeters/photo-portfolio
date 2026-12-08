import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { draft } from "@/db/schema";
import { anglesFor, firstDraft } from "@/drafts/angles";
import { checksFor, FOLD, LINKEDIN_LIMIT } from "@/drafts/checks";
import type { Profile } from "@/drafts/types";
import { baseURL } from "@/lib/auth";
import { toDraft } from "@/lib/data";
import type { TokenUser } from "@/lib/oauth";
import { captureServerEvent } from "@/lib/posthog-server";
import { briefFor } from "@/stories/load";
import type { Story } from "@/stories/model";
import { type McpTool, ToolError } from "./rpc";

/**
 * What Claude can do with a person's account, and nothing more: read their
 * Wire, their voice and their drafts, and save drafts to their Desk. It
 * can't post, send for review, or change My Voice; those stay on the Desk.
 */

export interface ToolContext {
  me: TokenUser;
  profile: Profile;
  /** The person's team, whose stories make their Wire. */
  teamId: string | null;
}

const MAX_TEXT = 6000;
const SHORT_SUMMARY = 280;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

const text = (args: Record<string, unknown>, name: string) => {
  const value = args[name];
  return typeof value === "string" ? value.trim() : "";
};

const required = (args: Record<string, unknown>, name: string) => {
  const value = text(args, name);
  if (!value) {
    throw new ToolError(`${name} is required.`);
  }
  return value;
};

const draftUrl = (id: string) => `${baseURL()}/drafts/${id}`;

/** The checks the Desk shows beside the editor, as Claude reads them. */
const checksOf = (body: string, profile: Profile, sourceTitle: string) =>
  checksFor(body, { never: profile.never, sourceTitle }).map((c) => ({
    level: c.level,
    note: c.text,
  }));

const storyOf = async (ctx: ToolContext, id: string): Promise<Story> => {
  const story = (await briefFor(ctx.profile, ctx.teamId)).stories.find(
    (s) => s.id === id
  );
  if (!story) {
    throw new ToolError(
      "No story with that id on the Wire today. Call list_stories for today's."
    );
  }
  return story;
};

const getMyVoice: McpTool<ToolContext> = {
  description:
    "The user's voice, from their My Voice page: name, role, topics, past posts to write like, and words they never use. Call this before writing anything.",
  inputSchema: { properties: {}, type: "object" },
  name: "get_my_voice",
  run: (_args, { profile }) =>
    Promise.resolve({
      name: profile.name,
      neverUse: profile.never,
      pastPosts: profile.voiceSamples || null,
      role: profile.role || null,
      rules: [
        `LinkedIn takes ${LINKEDIN_LIMIT} characters. The first ${FOLD} or so show before "see more", so the opening line carries the post.`,
        "Plain text, paragraphs split by a blank line. Five hashtags at most.",
        "Leave [brackets] for what only the user knows. Never make up facts, numbers, names or quotes.",
        "Name the source the story came from.",
      ],
      topics: profile.topics,
      ...(profile.voiceSamples
        ? {}
        : {
            note: "No past posts yet. Write plainly, and suggest the user adds some on My Voice.",
          }),
    }),
};

const listStories: McpTool<ToolContext> = {
  description:
    "Today's stories on the user's Wire, newest first: the company's and the user's own feeds. Each says who is making the claim (trust).",
  inputSchema: {
    properties: {
      limit: {
        description: `How many, up to ${MAX_LIMIT}. Default ${DEFAULT_LIMIT}.`,
        type: "number",
      },
    },
    type: "object",
  },
  name: "list_stories",
  run: async (args, { profile, teamId }) => {
    const brief = await briefFor(profile, teamId);
    const asked = typeof args.limit === "number" ? args.limit : DEFAULT_LIMIT;
    const limit = Math.min(Math.max(1, Math.floor(asked)), MAX_LIMIT);
    return {
      from: brief.from,
      ...(brief.sample
        ? { note: "These are sample stories: the Wire's source isn't set up." }
        : {}),
      ...(brief.error ? { problem: brief.error } : {}),
      stories: brief.stories.slice(0, limit).map((s) => ({
        id: s.id,
        ownFeed: s.mine === true,
        publishedAt: s.publishedAt,
        sources: s.sources.map((src) => src.name),
        summary:
          s.summary.length > SHORT_SUMMARY
            ? `${s.summary.slice(0, SHORT_SUMMARY)}…`
            : s.summary,
        title: s.title,
        topic: s.topic,
        trust: s.trust,
      })),
    };
  },
};

const getStory: McpTool<ToolContext> = {
  description:
    "One story in full (with the briefing's commentary, when it has one), the angles the user can take on it (with the Desk's starting frame for each), and the user's open draft of it if they started one.",
  inputSchema: {
    properties: { story_id: { type: "string" } },
    required: ["story_id"],
    type: "object",
  },
  name: "get_story",
  run: async (args, ctx) => {
    const { me } = ctx;
    const story = await storyOf(ctx, required(args, "story_id"));
    const [open] = await db()
      .select()
      .from(draft)
      .where(and(eq(draft.userId, me.id), eq(draft.storyId, story.id)))
      .orderBy(desc(draft.updatedAt))
      .limit(1);
    return {
      angles: anglesFor(story).map((a) => ({
        frame: firstDraft(story, a.id),
        id: a.id,
        label: a.label,
        use: a.use,
      })),
      existingDraft:
        open && open.status !== "posted"
          ? { id: open.id, status: open.status, text: open.text }
          : null,
      story: {
        commentary: story.commentary ?? null,
        id: story.id,
        publishedAt: story.publishedAt,
        sources: story.sources,
        summary: story.summary,
        title: story.title,
        topic: story.topic,
        trust: story.trust,
        url: story.url,
      },
    };
  },
};

const listDrafts: McpTool<ToolContext> = {
  description:
    "The user's drafts, newest first: status draft, in-review or posted.",
  inputSchema: {
    properties: {
      status: { enum: ["draft", "in-review", "posted"], type: "string" },
    },
    type: "object",
  },
  name: "list_drafts",
  run: async (args, { me }) => {
    const status = text(args, "status");
    const rows = await db()
      .select()
      .from(draft)
      .where(
        status
          ? and(eq(draft.userId, me.id), eq(draft.status, status))
          : eq(draft.userId, me.id)
      )
      .orderBy(desc(draft.updatedAt))
      .limit(MAX_LIMIT);
    return rows.map(toDraft).map((d) => ({
      ...d,
      url: draftUrl(d.id),
    }));
  },
};

const saveDraft: McpTool<ToolContext> = {
  description:
    "Saves a post to the user's Desk as a draft, for them to edit and post. Without draft_id it makes a new draft of the story; with it, it rewrites that draft (only while it is still a draft). Returns the Desk's checks: fix any 'block' before telling the user it is ready.",
  inputSchema: {
    properties: {
      angle: {
        description: "The angle's id, from get_story.",
        type: "string",
      },
      draft_id: { type: "string" },
      story_id: { type: "string" },
      text: {
        description:
          "The whole post, plain text, paragraphs split by a blank line.",
        type: "string",
      },
    },
    required: ["text"],
    type: "object",
  },
  name: "save_draft",
  run: async (args, ctx) => {
    const { me, profile } = ctx;
    const body = required(args, "text").slice(0, MAX_TEXT);
    const draftId = text(args, "draft_id");
    if (draftId) {
      const [row] = await db()
        .update(draft)
        .set({ text: body, updatedAt: new Date() })
        .where(
          and(
            eq(draft.id, draftId),
            eq(draft.userId, me.id),
            eq(draft.status, "draft")
          )
        )
        .returning();
      if (!row) {
        throw new ToolError(
          "No draft of yours with that id that is still a draft. One in review or posted can't be changed from here."
        );
      }
      return {
        checks: checksOf(body, profile, row.storyTitle),
        id: row.id,
        url: draftUrl(row.id),
      };
    }
    const story = await storyOf(ctx, required(args, "story_id"));
    const angles = anglesFor(story).map((a) => a.id);
    const asked = text(args, "angle");
    const angle = angles.includes(asked) ? asked : "seen";
    const id = crypto.randomUUID();
    await db().insert(draft).values({
      angle,
      id,
      status: "draft",
      storyId: story.id,
      storyTitle: story.title,
      text: body,
      userId: me.id,
    });
    await captureServerEvent(me.id, "draft_created", {
      angle,
      draft_id: id,
      status: "draft",
      via: "claude_connector",
    });
    return {
      checks: checksOf(body, profile, story.title),
      id,
      url: draftUrl(id),
    };
  },
  writes: true,
};

export const TOOLS: McpTool<ToolContext>[] = [
  getMyVoice,
  listStories,
  getStory,
  listDrafts,
  saveDraft,
];
