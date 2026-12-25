import type { BrandComponent, ComponentLayer } from "../../components/model";
import { isDrawingConfig } from "../../drawing/drawing";
import { REDRAW_EVENT } from "../generators/glKeeper";
import { outlineFontFor } from "../generators/vectorType";
import { photo, rect, said, setText } from "./layoutKit";
import {
  type Field,
  type Layout,
  type LayoutKit,
  layoutsTool,
} from "./layoutTool";
import { raw } from "./tape";

/**
 * Templates: frames designed on the canvas and saved to the Studio (Save to
 * Studio, in the frame editor). Each is kept as a brand component marked as
 * a template, its layers where they sat on the frame. Here each becomes a
 * layout: its layers drawn at whatever size the Studio is making, with the
 * Studio's words, photo and colors in the layers given a role (the Template
 * role in the frame editor), and every other layer as it was designed.
 */

/** What a layer stands for in a template (config.templateRole). */
export const TEMPLATE_ROLES = [
  "kicker",
  "headline",
  "body",
  "cta",
  "handle",
  "photo",
] as const;
export type TemplateRole = (typeof TEMPLATE_ROLES)[number];

const WORD_ROLES = new Set<string>([
  "kicker",
  "headline",
  "body",
  "cta",
  "handle",
]);

export const roleOf = (config: unknown): TemplateRole | null => {
  const role = (config as { templateRole?: unknown } | null)?.templateRole;
  return typeof role === "string" &&
    (TEMPLATE_ROLES as readonly string[]).includes(role)
    ? (role as TemplateRole)
    : null;
};

/* ---------------------------------------------------- the template's pictures */

type Picture = HTMLImageElement;
const pictures = new Map<string, Picture | null>();

/**
 * A picture the template was designed with, decoded for drawing. Null until
 * it has loaded; the preview is redrawn when it does.
 */
const pictureFor = (url: string): Picture | null => {
  if (pictures.has(url)) {
    return pictures.get(url) ?? null;
  }
  pictures.set(url, null);
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    pictures.set(url, img);
    window.dispatchEvent(new Event(REDRAW_EVENT));
  };
  img.src = url;
  return null;
};

/* ------------------------------------------------------------------ drawing */

const HEX = /^#[\da-f]{6}(?:[\da-f]{2})?$/i;
const own = (value: unknown, fallback: string): string =>
  typeof value === "string" && HEX.test(value) ? value : fallback;

/** The color a role's words take: the Studio's when picked, else the design's. */
const roleColor = (k: LayoutKit, role: TemplateRole | null, mine: string) => {
  if (role === "headline") {
    return k.c.head ?? mine;
  }
  if (role === "kicker") {
    return k.c.kicker ?? mine;
  }
  if (role === "body" || role === "handle") {
    return k.c.text ?? mine;
  }
  return mine;
};

interface Scale {
  s: number;
  sx: number;
  sy: number;
}

const drawText = (k: LayoutKit, l: ComponentLayer, at: Scale): string => {
  const role = roleOf(l.config);
  const style = l.textStyle;
  const family = String(style?.family || "DM Sans");
  const weight = Number(style?.weight) || 400;
  const font = outlineFontFor(family, weight);
  const words =
    role && WORD_ROLES.has(role)
      ? said(k.v, role as Field) || ""
      : String(l.body ?? "");
  const fill = roleColor(k, role, own(style?.color, k.c.ink));
  const x = l.x * at.sx;
  const y = l.y * at.sy;
  return setText(font, words, {
    align:
      style?.align === "center" || style?.align === "right"
        ? style.align
        : "left",
    fill,
    keep: role === "headline",
    lead: Number(style?.lineHeight) || 1.25,
    maxH: Math.max(l.height * at.sy * 1.5, k.H - y - k.m),
    size: (Number(l.fontSize) || 16) * at.s,
    track: Number(style?.letterSpacing) || 0,
    upper: style?.transform === "uppercase",
    w: l.width * at.sx,
    x,
    y,
  }).svg;
};

const drawShape = (l: ComponentLayer, at: Scale): string => {
  const { config } = l;
  if (!isDrawingConfig(config)) {
    return "";
  }
  const x = l.x * at.sx;
  const y = l.y * at.sy;
  const w = l.width * at.sx;
  const h = l.height * at.sy;
  const fill = own(config.fill, "none");
  const stroke =
    config.strokeWidth > 0 && HEX.test(config.stroke)
      ? ` stroke="${config.stroke}" stroke-width="${config.strokeWidth * at.s}"`
      : "";
  const fade =
    typeof config.opacity === "number" && config.opacity < 1
      ? ` opacity="${config.opacity}"`
      : "";
  if (config.tool === "ellipse") {
    return raw(
      `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${fill}"${stroke}${fade}/>`
    );
  }
  const radius =
    config.tool === "rounded" || config.tool === "rect"
      ? (config.radius ?? (config.tool === "rounded" ? 16 : 0)) * at.s
      : 0;
  if (fill !== "none" && !stroke && !fade) {
    return rect(x, y, w, h, fill, radius);
  }
  return raw(
    `<rect x="${x}" y="${y}" width="${w}" height="${h}"${radius ? ` rx="${radius}"` : ""} fill="${fill}"${stroke}${fade}/>`
  );
};

const drawPicture = (k: LayoutKit, l: ComponentLayer, at: Scale): string => {
  const box = {
    h: l.height * at.sy,
    w: l.width * at.sx,
    x: l.x * at.sx,
    y: l.y * at.sy,
  };
  if (roleOf(l.config) === "photo") {
    return photo(k.image, box, k.c.muted);
  }
  const url = l.imageUrl;
  return url
    ? photo(pictureFor(url), box, k.c.muted, "rect", 0, "cover", 0, url)
    : "";
};

/** A saved template as a layout of its own. */
export const templateLayout = (c: BrandComponent): Layout => {
  const sample: Record<string, string> = {};
  for (const l of c.layers) {
    const role = roleOf(l.config);
    if (role && WORD_ROLES.has(role) && l.body) {
      sample[role] = l.body;
    }
  }
  const hasPhoto = c.layers.some((l) => roleOf(l.config) === "photo");
  return {
    draw: (k) => {
      const at = {
        s: Math.min(k.W / c.width, k.H / c.height),
        sx: k.W / c.width,
        sy: k.H / c.height,
      };
      return c.layers
        .map((l) => {
          if (l.kind === "text" || l.kind === "note") {
            return drawText(k, l, at);
          }
          if (l.kind === "drawing") {
            return drawShape(l, at);
          }
          if (l.kind === "photo" || l.kind === "reference") {
            return drawPicture(k, l, at);
          }
          return "";
        })
        .join("");
    },
    id: `template-${c.id}`,
    label: c.name,
    ...(hasPhoto ? { picture: "photo" as const } : {}),
    words: sample,
  };
};

/* ----------------------------------------------------------------- the tool */

/** The templates now listed: filled in place as the brand's load. */
const LAYOUTS: Layout[] = [];

const EMPTY: Layout = {
  draw: (k) =>
    setText(k.body, "No templates yet. In a frame, press Save to Studio.", {
      align: "center",
      fill: k.c.muted,
      size: k.u * 4,
      w: k.W - k.m * 2,
      x: k.m,
      y: k.H / 2 - k.u * 4,
    }).svg,
  id: "template-none",
  label: "No templates yet",
  words: {},
};

export const templatesTool = layoutsTool({
  blurb:
    "Your own templates: frames designed on the canvas and saved here with Save to Studio. The words, photo and colors you set fill the layers given a role.",
  id: "templates",
  layouts: LAYOUTS,
  name: "My Templates",
});

/** The active brand's templates, put in the Studio's list. */
export const setTemplates = (components: BrandComponent[]) => {
  const next = components
    .filter((c) => c.placement.template === 1)
    .map(templateLayout);
  LAYOUTS.splice(0, LAYOUTS.length, ...(next.length > 0 ? next : [EMPTY]));
  const pick = templatesTool.params.find((p) => p.key === "layout");
  if (pick && pick.type === "select") {
    pick.options.splice(
      0,
      pick.options.length,
      ...LAYOUTS.map((l) => ({ label: l.label, value: l.id }))
    );
    pick.default = LAYOUTS[0]?.id ?? "";
  }
  templatesTool.looks = LAYOUTS.map((l) => ({
    name: l.label,
    values: { layout: l.id },
  }));
};

setTemplates([]);
