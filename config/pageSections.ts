import { cleanKitShader, type KitShader } from "./kitShaders.js";
import { slugify } from "./pageRoute.js";
import { cleanSectionStyle, type SectionStyle } from "./pageSectionStyle.js";
import { cleanSectionFont, type SectionFont } from "./sectionFont.js";

export interface PageContentSection extends SectionStyle {
  anchor: string;
  body: string;
  bodyFont?: SectionFont;
  eyebrow: string;
  heading: string;
  headingFont?: SectionFont;
  href: string;
  id: string;
  linkLabel: string;
  placement: "hero" | "section" | "footer";
  shader?: KitShader;
  shaderOpacity?: number;
}
const key = /^[\w-]{1,80}$/;
export const sectionHref = (value: string) => {
  if (value.startsWith("#")) {
    return value;
  }
  try {
    const url = new URL(value);
    return ["http:", "https:", "mailto:"].includes(url.protocol)
      ? url.href
      : "";
  } catch {
    return "";
  }
};
export function cleanPageSections(value: unknown): PageContentSection[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const out: PageContentSection[] = [];
  const ids = new Set<string>();
  const anchors = new Set<string>(["main", "root"]);
  let hero = false;
  for (const item of value.slice(0, 32)) {
    if (
      !item ||
      typeof item !== "object" ||
      typeof item.id !== "string" ||
      !key.test(item.id) ||
      ids.has(item.id)
    ) {
      continue;
    }
    const str = (k: string, limit = 160) =>
      typeof item[k] === "string" ? item[k].slice(0, limit) : "";
    const role = item.placement;
    let placement: PageContentSection["placement"] = "section";
    if (role === "footer") {
      placement = "footer";
    }
    if (role === "hero" && !hero) {
      placement = "hero";
      hero = true;
    }
    let anchor = slugify(str("anchor")) || "section";
    const base = anchor;
    let suffix = 2;
    while (anchors.has(anchor)) {
      anchor = `${base}-${suffix}`;
      suffix += 1;
    }
    ids.add(item.id);
    anchors.add(anchor);
    const shader = cleanKitShader(item.shader);
    out.push({
      anchor,
      body: str("body", 12_000),
      bodyFont: cleanSectionFont(item.bodyFont),
      eyebrow: str("eyebrow"),
      heading: str("heading", 300),
      headingFont: cleanSectionFont(item.headingFont),
      href: sectionHref(str("href", 2000)),
      id: item.id,
      linkLabel: str("linkLabel"),
      placement,
      ...cleanSectionStyle(item),
      ...(shader
        ? {
            shader,
            ...(Number.isFinite(item.shaderOpacity)
              ? {
                  shaderOpacity: Math.min(100, Math.max(0, item.shaderOpacity)),
                }
              : {}),
          }
        : {}),
    });
  }
  return out;
}
