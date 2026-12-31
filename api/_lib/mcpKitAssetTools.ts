import { sanitizeKitDoc } from "../../config/brandKit.js";
import { MAX_MOTION } from "../../config/kitMotion.js";
import { MAX_SCREENS } from "../../config/kitScreens.js";
import { CASES, MAX_SPACING, MAX_STYLES } from "../../config/typeScale.js";
import { writeKitVersion } from "./brandKitStore.js";
import type { getSql } from "./db.js";
import { type McpTool, ToolError } from "./mcp.js";
import { findKit } from "./mcpBrandTools.js";

/**
 * A brand kit's assets and type sizes through the site connector: its
 * animations, its product screens and its text styles. Each tool replaces the
 * whole list, as set_brand_palette does, and writes a new kit version, so the
 * list before stays in the kit's history.
 */

interface Ctx {
  sql: ReturnType<typeof getSql>;
}

const KIT = { description: "Brand kit name or id", type: "string" };
const TEXT = { type: "string" };
const NUMBER = { type: "number" };

/** What was sent and couldn't be kept, so nothing goes missing in silence. */
const countOf = (value: unknown) => (Array.isArray(value) ? value.length : 0);

const setBrandMotion: McpTool<Ctx> = {
  description:
    "Replace a brand kit's animations, in order. Each is a link to a page that plays one, or to a .riv file with `rive.artboard` saying which artboard to play; the public guide plays both. Pass the ones to keep as get_brand_kit gives them, ids included. Saved as a new version of the kit.",
  inputSchema: {
    properties: {
      kit: KIT,
      motion: {
        description: `The animations, at most ${MAX_MOTION}`,
        items: {
          properties: {
            height: {
              description: "Height in px, for a page (160 to 900)",
              type: "number",
            },
            id: TEXT,
            label: { description: "Its name", type: "string" },
            note: {
              description: "What it shows, and where it is used",
              type: "string",
            },
            rive: {
              description: "Only for a .riv link",
              properties: {
                artboard: {
                  description: "The wide artboard's name",
                  type: "string",
                },
                background: { description: "#rrggbb", type: "string" },
                color: { description: "#rrggbb", type: "string" },
                file: {
                  description: "A smaller .riv to download instead",
                  type: "string",
                },
                phone: {
                  description: "The narrow artboard's name",
                  type: "string",
                },
                stateMachine: {
                  description: "Leave out to play Main",
                  type: "string",
                },
              },
              required: ["artboard"],
              type: "object",
            },
            url: { description: "https://…", type: "string" },
          },
          required: ["label", "url"],
          type: "object",
        },
        type: "array",
      },
    },
    required: ["kit", "motion"],
    type: "object",
  },
  name: "set_brand_motion",
  run: async (args, { sql }) => {
    const found = await findKit(sql, args.kit);
    const { motion } = sanitizeKitDoc({ motion: args.motion });
    if (motion.length === 0) {
      throw new ToolError("No usable animations: each needs a web link.");
    }
    const version = await writeKitVersion(sql, found.id, {
      ...found.doc,
      motion,
    });
    return {
      dropped: countOf(args.motion) - motion.length,
      kit: found.name,
      motion,
      version: version?.version ?? null,
    };
  },
  writes: true,
};

const setBrandScreens: McpTool<Ctx> = {
  description:
    "Replace a brand kit's product screens, in order: a name, what the picture shows, and one picture for light and one for dark, each a link or a path on this site. The public guide shows them and saves them as PNG. Saved as a new version of the kit.",
  inputSchema: {
    properties: {
      kit: KIT,
      screens: {
        description: `The screens, at most ${MAX_SCREENS}`,
        items: {
          properties: {
            dark: { description: "The dark picture", type: "string" },
            height: { description: "The pictures' height", type: "number" },
            id: {
              description: "Short and unique, used in the file name",
              type: "string",
            },
            light: { description: "The light picture", type: "string" },
            name: TEXT,
            note: {
              description: "What it shows, for the caption and alt text",
              type: "string",
            },
            width: { description: "The pictures' width", type: "number" },
          },
          required: ["dark", "height", "id", "light", "name", "width"],
          type: "object",
        },
        type: "array",
      },
    },
    required: ["kit", "screens"],
    type: "object",
  },
  name: "set_brand_screens",
  run: async (args, { sql }) => {
    const found = await findKit(sql, args.kit);
    const { screens = [] } = sanitizeKitDoc({ screens: args.screens });
    if (screens.length === 0) {
      throw new ToolError(
        "No usable screens: each needs an id, a name, a size and both pictures."
      );
    }
    const version = await writeKitVersion(sql, found.id, {
      ...found.doc,
      screens,
    });
    return {
      dropped: countOf(args.screens) - screens.length,
      kit: found.name,
      screens: screens.map((s) => s.name),
      version: version?.version ?? null,
    };
  },
  writes: true,
};

const setBrandTypeScale: McpTool<Ctx> = {
  description:
    "Replace a brand kit's text styles: each a name (display, h1, body…), the face that sets it, its size in px, weight, line height, tracking in em and case. Leave out spacing to keep the spacing steps the kit has. Saved as a new version of the kit.",
  inputSchema: {
    properties: {
      kit: KIT,
      spacing: {
        description: `Spacing steps in px, at most ${MAX_SPACING}`,
        items: NUMBER,
        type: "array",
      },
      styles: {
        description: `The text styles, largest first, at most ${MAX_STYLES}`,
        items: {
          properties: {
            case: { enum: [...CASES], type: "string" },
            face: { enum: ["body", "headline"], type: "string" },
            lineHeight: NUMBER,
            name: TEXT,
            size: NUMBER,
            tracking: NUMBER,
            weight: NUMBER,
          },
          required: ["face", "lineHeight", "name", "size", "weight"],
          type: "object",
        },
        type: "array",
      },
    },
    required: ["kit", "styles"],
    type: "object",
  },
  name: "set_brand_type_scale",
  run: async (args, { sql }) => {
    const found = await findKit(sql, args.kit);
    const { typeScale } = sanitizeKitDoc({
      typeScale: {
        spacing: Array.isArray(args.spacing)
          ? args.spacing
          : (found.resolvedDoc.typeScale?.spacing ?? []),
        styles: args.styles,
      },
    });
    if (!typeScale || typeScale.styles.length === 0) {
      throw new ToolError("No usable text styles: each needs a name.");
    }
    const version = await writeKitVersion(sql, found.id, {
      ...found.doc,
      typeScale,
    });
    return {
      kit: found.name,
      typeScale,
      version: version?.version ?? null,
    };
  },
  writes: true,
};

export const KIT_ASSET_TOOLS: McpTool<Ctx>[] = [
  setBrandMotion,
  setBrandScreens,
  setBrandTypeScale,
];
