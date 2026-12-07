import { randomUUID } from "node:crypto";
import type { BrandKitDoc } from "../../config/brandKit.js";
import { createConcept } from "../../config/conceptDefaults.js";
import { type PageDesign, pageDesignOf } from "../../config/pageDesign.js";
import { slugify } from "../../config/pageRoute.js";
import type { PageContentSection } from "../../config/pageSections.js";
import {
  designedSection,
  SECTION_DESIGNS,
  type SectionDesignId,
} from "../../config/sectionDesigns.js";
import type { BoardItemDto } from "./boards.js";
import { loadKits } from "./brandKitStore.js";
import { type McpTool, ToolError } from "./mcp.js";
import {
  added,
  board,
  boardIdOf,
  num,
  read,
  write,
  writePageIf,
} from "./mcpBoardTools.js";
import type { ToolCtx } from "./mcpTools.js";

/**
 * Website pages as tools: a page of the board's site, its address, and its
 * sections made from the page builder's section designs (config/
 * sectionDesigns.ts) in the brand kit's type, colors and components. The
 * same page the builder makes, so it opens there to be refined, and Deploy
 * site to Vercel publishes it (api/_lib/siteDeploy.ts).
 */

type Sql = ToolCtx["sql"];

const DESIGN_IDS = SECTION_DESIGNS.map((d) => d.id);
const isDesign = (value: unknown): value is SectionDesignId =>
  DESIGN_IDS.includes(value as SectionDesignId);

const designList = {
  description: `Section designs, in order: ${DESIGN_IDS.join(", ")}`,
  items: { enum: DESIGN_IDS, type: "string" },
  type: "array",
};

const kitDoc = async (
  sql: Sql,
  kitId: unknown,
  /** A page's stored kit may have been deleted since: build without it. */
  missing: "throw" | "plain" = "throw"
): Promise<{ doc: BrandKitDoc | null; id: string | null }> => {
  if (typeof kitId !== "string" || !kitId) {
    return { doc: null, id: null };
  }
  const kit = (await loadKits(sql)).find((k) => k.id === kitId);
  if (!kit) {
    if (missing === "plain") {
      return { doc: null, id: null };
    }
    throw new ToolError("There is no brand kit with that id (list_brand_kits)");
  }
  return { doc: kit.resolvedDoc, id: kit.id };
};

/**
 * The first section-N anchor no section uses. Counting sections gave the
 * hero's slot and removed sections' numbers away, so two sections could
 * share an anchor and an in-page link went to the wrong one.
 */
const freeAnchor = (used: Set<string>): string => {
  let n = 1;
  while (used.has(`section-${n}`)) {
    n += 1;
  }
  used.add(`section-${n}`);
  return `section-${n}`;
};

/** A section of a design, with an anchor no other section has. */
const sectionOf = (
  design: SectionDesignId,
  used: Set<string>,
  doc: BrandKitDoc | null
): PageContentSection =>
  designedSection(
    {
      anchor: freeAnchor(used),
      body: "",
      eyebrow: "",
      heading: "New section",
      href: "",
      id: randomUUID(),
      linkLabel: "",
      placement: "section",
    },
    design,
    doc
  );

/** The page frame and its page, or a clear error. */
const pageFrame = (items: BoardItemDto[], frameId: unknown) => {
  const frame = items.find((i) => i.id === frameId && i.kind === "frame");
  const page = frame ? pageDesignOf(frame.config) : null;
  if (!(frame && page)) {
    throw new ToolError("That isn't a page frame on the board (read_board)");
  }
  return { frame, page };
};

/**
 * Reads a page frame, changes its page and saves it only if nobody changed
 * it meanwhile; otherwise reads again and redoes the change. Two calls at
 * once on one page each wrote back the page they had read, and the later
 * one lost the earlier one's section.
 */
const changePage = async <T>(
  sql: Sql,
  boardId: string,
  frameId: unknown,
  change: (
    page: PageDesign
  ) =>
    | Promise<{ page: PageDesign; result: T }>
    | { page: PageDesign; result: T },
  attemptsLeft = 3
): Promise<T> => {
  const { frame, page } = pageFrame(await read(sql, boardId), frameId);
  const before = (frame.config as { pageDesign?: unknown } | null)?.pageDesign;
  const next = await change(page);
  if (await writePageIf(sql, boardId, frame, before, next.page)) {
    return next.result;
  }
  if (attemptsLeft <= 1) {
    throw new ToolError(
      "That page kept changing while this ran. Read it again and retry."
    );
  }
  return changePage(sql, boardId, frameId, change, attemptsLeft - 1);
};

const listSectionDesigns: McpTool<ToolCtx> = {
  description:
    "The section designs a page is built from: hero-free content sections such as features, steps, stats, logos, testimonials, pricing, faq, team, gallery, split (picture and words), cta and contact, each filled with the brand kit's components.",
  inputSchema: { properties: {}, type: "object" },
  name: "list_section_designs",
  run: async () => SECTION_DESIGNS,
};

const createSitePage: McpTool<ToolCtx> = {
  description:
    "Make a page of the board's website: a page frame with its address, title, a hero (its first screen) and sections from the section designs, in a brand kit's type, colors and components. Give home: true for the site's home page. It opens in the page builder to refine, and deploys with the board's site.",
  inputSchema: {
    properties: {
      board,
      description: { type: "string" },
      hero: {
        description:
          "The page's first screen: a big heading, a line under it and a button. The heading is the title unless given.",
        properties: {
          body: { type: "string" },
          heading: { type: "string" },
          href: { type: "string" },
          linkLabel: { type: "string" },
        },
        type: "object",
      },
      home: { type: "boolean" },
      kitId: {
        description: "A brand kit's id (list_brand_kits)",
        type: "string",
      },
      sections: designList,
      slug: { description: "The page's address, like about", type: "string" },
      title: { type: "string" },
      x: { type: "number" },
      y: { type: "number" },
    },
    required: ["board", "title"],
    type: "object",
  },
  name: "create_site_page",
  run: async (args, { sql }) => {
    const boardId = boardIdOf(args);
    const items = await read(sql, boardId);
    const kit = await kitDoc(sql, args.kitId);
    const title = String(args.title).slice(0, 120);
    const designs = (Array.isArray(args.sections) ? args.sections : [])
      .filter(isDesign)
      .slice(0, 20);
    const hero = (args.hero ?? {}) as Record<string, unknown>;
    const said = (key: string, max: number) =>
      typeof hero[key] === "string" ? (hero[key] as string).slice(0, max) : "";
    const used = new Set(["top"]);
    // The first screen is the hero: without one, a page opened on an empty
    // screen with its sections below the fold.
    const sections = [
      {
        anchor: "top",
        body: said("body", 600),
        eyebrow: "",
        heading: said("heading", 200) || title,
        href: said("href", 500),
        id: randomUUID(),
        linkLabel: said("linkLabel", 60),
        placement: "hero" as const,
      },
      ...designs.map((d) => sectionOf(d, used, kit.doc)),
    ];
    const page: PageDesign = {
      boxes: {},
      concept: { ...createConcept(kit.doc), elements: [], title },
      height: 900,
      kitId: kit.id,
      route: {
        description:
          typeof args.description === "string"
            ? args.description.slice(0, 300)
            : "",
        home: args.home === true,
        slug: slugify(String(args.slug ?? title)) || "page",
        title,
      },
      sections,
      version: 1,
      width: 1440,
    };
    const frame = added(items, {
      body: title,
      config: { pageDesign: page },
      height: 450,
      kind: "frame",
      width: 720,
      x: Math.round(num(args.x, 0)),
      y: Math.round(num(args.y, 0)),
      z: Math.min(0, ...items.map((item) => item.z)) - 1,
    });
    await write(sql, boardId, [frame]);
    return {
      frameId: frame.id,
      sections: sections.map((s) => ({ heading: s.heading, id: s.id })),
    };
  },
  writes: true,
};

const readPage: McpTool<ToolCtx> = {
  description:
    "Read a page frame: its address and title, and each section's id, design words (heading, eyebrow, body, link) and its components' text.",
  inputSchema: {
    properties: { board, frame: { type: "string" } },
    required: ["board", "frame"],
    type: "object",
  },
  name: "read_page",
  run: async (args, { sql }) => {
    const { page } = pageFrame(await read(sql, boardIdOf(args)), args.frame);
    return {
      kitId: page.kitId,
      route: page.route ?? null,
      sections: (page.sections ?? []).map((s) => ({
        body: s.body,
        components: (s.slot?.elements ?? []).map((e) => ({
          id: e.id,
          kind: e.kind,
          text: e.text ?? "",
        })),
        eyebrow: s.eyebrow,
        heading: s.heading,
        href: s.href,
        id: s.id,
        linkLabel: s.linkLabel,
        placement: s.placement,
      })),
    };
  },
};

const addPageSection: McpTool<ToolCtx> = {
  description:
    "Add a section to a page frame from a section design, then set its words. It goes last, or after the section id given.",
  inputSchema: {
    properties: {
      after: { type: "string" },
      board,
      body: { type: "string" },
      design: { enum: DESIGN_IDS, type: "string" },
      frame: { type: "string" },
      heading: { type: "string" },
    },
    required: ["board", "frame", "design"],
    type: "object",
  },
  name: "add_page_section",
  run: async (args, { sql }) => {
    const boardId = boardIdOf(args);
    const { design } = args;
    if (!isDesign(design)) {
      throw new ToolError(`design is one of: ${DESIGN_IDS.join(", ")}`);
    }
    return await changePage(sql, boardId, args.frame, async (page) => {
      const sections = page.sections ?? [];
      if (sections.length >= 32) {
        throw new ToolError("A page holds at most 32 sections");
      }
      const { doc } = await kitDoc(sql, page.kitId, "plain");
      const used = new Set(sections.map((s) => s.anchor));
      const made = sectionOf(design, used, doc);
      const section = {
        ...made,
        ...(typeof args.heading === "string" ? { heading: args.heading } : {}),
        ...(typeof args.body === "string" ? { body: args.body } : {}),
      };
      const at = sections.findIndex((s) => s.id === args.after);
      const next =
        at === -1
          ? [...sections, section]
          : [...sections.slice(0, at + 1), section, ...sections.slice(at + 1)];
      return {
        page: { ...page, sections: next },
        result: { sectionId: section.id },
      };
    });
  },
  writes: true,
};

const setPageSection: McpTool<ToolCtx> = {
  description:
    "Change a page section's words: heading, eyebrow, body, link label and link, and the text of its components by id (from read_page). Or remove it with remove: true.",
  inputSchema: {
    properties: {
      board,
      body: { type: "string" },
      components: {
        items: {
          properties: { id: { type: "string" }, text: { type: "string" } },
          required: ["id", "text"],
          type: "object",
        },
        type: "array",
      },
      eyebrow: { type: "string" },
      frame: { type: "string" },
      heading: { type: "string" },
      href: { type: "string" },
      linkLabel: { type: "string" },
      remove: { type: "boolean" },
      sectionId: { type: "string" },
    },
    required: ["board", "frame", "sectionId"],
    type: "object",
  },
  name: "set_page_section",
  run: async (args, { sql }) => {
    const boardId = boardIdOf(args);
    return await changePage(sql, boardId, args.frame, (page) => {
      const sections = page.sections ?? [];
      if (!sections.some((s) => s.id === args.sectionId)) {
        throw new ToolError(
          "That page has no section with that id (read_page)"
        );
      }
      const texts = new Map(
        (Array.isArray(args.components) ? args.components : []).map((c) => [
          String((c as { id?: unknown }).id),
          String((c as { text?: unknown }).text ?? ""),
        ])
      );
      const words = (
        key: "body" | "eyebrow" | "heading" | "href" | "linkLabel"
      ) =>
        typeof args[key] === "string" ? { [key]: args[key] as string } : {};
      const next =
        args.remove === true
          ? sections.filter((s) => s.id !== args.sectionId)
          : sections.map((s) =>
              s.id === args.sectionId
                ? {
                    ...s,
                    ...words("heading"),
                    ...words("eyebrow"),
                    ...words("body"),
                    ...words("linkLabel"),
                    ...words("href"),
                    ...(s.slot
                      ? {
                          slot: {
                            ...s.slot,
                            elements: s.slot.elements.map((e) =>
                              texts.has(e.id)
                                ? { ...e, text: texts.get(e.id) ?? "" }
                                : e
                            ),
                          },
                        }
                      : {}),
                  }
                : s
            );
      return {
        page: { ...page, sections: next },
        result: { sections: next.length },
      };
    });
  },
  writes: true,
};

export const PAGE_TOOLS: McpTool<ToolCtx>[] = [
  listSectionDesigns,
  createSitePage,
  readPage,
  addPageSection,
  setPageSection,
];
