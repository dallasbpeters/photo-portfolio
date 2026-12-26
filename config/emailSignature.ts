import type { BrandKitDoc } from "./brandKit.ts";
import { chosenLogo } from "./logoSet.ts";

/**
 * A brand's email signature, as HTML an email client keeps.
 *
 * Mail clients are a hostile place for markup: Gmail drops <style> blocks and
 * classes, Outlook (Word's renderer) ignores flex, grid, max-width and most of
 * the box model, and several strip SVG and data: images. So the signature is
 * nested presentation tables with inline styles on the cells, a hosted PNG
 * logo with width and height attributes, hex colors, web-safe font fallbacks,
 * links with their color and decoration spelled out, and nothing wider than
 * 600px. No script, no background images, no external CSS.
 *
 * Dependency-free: the guide previews it and copies it.
 */

export interface SignatureFields {
  email: string;
  name: string;
  phone: string;
  title: string;
  website: string;
}

export interface SignatureLook {
  /** The email and website links. */
  accent: string;
  /** The brand's name, the logo's alt text. */
  brand: string;
  /** The brand's typeface name, first in the stack, before the fallbacks. */
  font: string | null;
  /** Name and body text. */
  ink: string;
  logo: { height: number; url: string; width: number } | null;
  /** Title and contact lines. */
  muted: string;
  /** The rule between the logo and the text. */
  rule: string;
}

const HEX6 = /^#[0-9a-f]{6}$/i;
const FONT_NAME = /^[\w .'-]{1,60}$/;
const ESCAPES: Record<string, string> = {
  "'": "&#39;",
  '"': "&quot;",
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
};
const ESCAPABLE = /[&<>"']/g;
export const esc = (s: string) => s.replace(ESCAPABLE, (c) => ESCAPES[c] ?? c);
const NOT_DIAL = /[^\d+]/g;
const HAS_SCHEME = /^https?:\/\//i;
const SCHEME = /^https?:\/\//i;
const TRAILING_SLASH = /\/$/;
const LIGHT_LOGO = /light|primary|default/i;
const REVERSED_LOGO = /dark|white|reverse|inverse|knock/i;
const QUOTES = /'/g;

const hex = (value: string | undefined, fallback: string) =>
  value && HEX6.test(value) ? value.toLowerCase() : fallback;

const rolesOf = (role: string) =>
  role.split(",").map((r) => r.trim().toLowerCase());

/** The first color holding a role, trying the roles in the order given. */
const roleHex = (doc: BrandKitDoc, roles: string[]): string | undefined => {
  for (const role of roles) {
    const hit = doc.palette.find(
      (p) => rolesOf(p.role).includes(role) && HEX6.test(p.value)
    );
    if (hit) {
      return hit.value;
    }
  }
  return undefined;
};

/** The kit's colors and body face, as a signature can use them. */
export const signatureLookOf = (
  doc: BrandKitDoc,
  brand: string,
  logo: SignatureLook["logo"]
): SignatureLook => {
  const body =
    doc.typefaces.find((t) =>
      rolesOf(t.role).some((r) => r === "body" || r === "text")
    ) ?? doc.typefaces[0];
  const accent = hex(
    roleHex(doc, ["link", "button", "primary", "accent"]),
    "#1a56db"
  );
  return {
    accent,
    brand,
    font: body && FONT_NAME.test(body.name) ? body.name : null,
    ink: hex(roleHex(doc, ["ink", "text", "foreground"]), "#1f2328"),
    logo,
    muted: hex(
      roleHex(doc, ["muted-text", "muted text", "muted", "secondary text"]),
      "#5f6670"
    ),
    rule: hex(roleHex(doc, ["accent", "border"]), accent),
  };
};

/**
 * Where a kit's signature logo is served as a PNG (api/brand-kits, rewritten in
 * vercel.json). By id, not slug: a signature lives in people's mail settings
 * for years, and a rename must not break the picture in it.
 */
export const signatureLogoPath = (kitId: string) =>
  `/brand/${encodeURIComponent(kitId)}/email-logo.png`;

/** The logo's height in the PNG: twice the 48px it shows at, for sharp screens. */
export const SIGNATURE_LOGO_PX = 96;

/** The logo a signature uses: one made for a light ground, else the first. */
export const signatureLogoUrl = (doc: BrandKitDoc): string | null => {
  const light =
    chosenLogo(doc.logos, "light") ??
    doc.logos.find((l) => LIGHT_LOGO.test(l.label));
  const notReversed = doc.logos.find((l) => !REVERSED_LOGO.test(l.label));
  return (light ?? notReversed ?? doc.logos[0])?.url ?? null;
};

export const fontStack = (font: string | null) =>
  `${font ? `'${font.replace(QUOTES, "")}', ` : ""}Arial, Helvetica, sans-serif`;

export const hrefOf = (website: string) =>
  HAS_SCHEME.test(website) ? website : `https://${website}`;

export const shownSite = (website: string) =>
  website.replace(SCHEME, "").replace(TRAILING_SLASH, "");

/** A phone number as a link a phone can dial. */
export const telHref = (phone: string) => `tel:${phone.replace(NOT_DIAL, "")}`;

export const link = (href: string, text: string, color: string) =>
  `<a href="${esc(href)}" style="color:${color};text-decoration:none;">${esc(text)}</a>`;

/** The signature's HTML: tables, inline styles, nothing a client strips. */
export const signatureHtml = (
  fields: SignatureFields,
  look: SignatureLook
): string => {
  const font = fontStack(look.font);
  const cell = (style: string, inner: string) =>
    `<tr><td style="font-family:${font};${style}">${inner}</td></tr>`;
  const contact = [
    fields.phone.trim()
      ? link(telHref(fields.phone), fields.phone.trim(), look.muted)
      : "",
    fields.email.trim()
      ? link(`mailto:${fields.email.trim()}`, fields.email.trim(), look.accent)
      : "",
    fields.website.trim()
      ? link(
          hrefOf(fields.website.trim()),
          shownSite(fields.website.trim()),
          look.accent
        )
      : "",
  ].filter(Boolean);
  const rows = [
    fields.name.trim()
      ? cell(
          `font-size:15px;line-height:20px;font-weight:bold;color:${look.ink};padding:0 0 2px 0;`,
          esc(fields.name.trim())
        )
      : "",
    fields.title.trim()
      ? cell(
          `font-size:13px;line-height:18px;color:${look.muted};padding:0 0 6px 0;`,
          esc(fields.title.trim())
        )
      : "",
    ...contact.map((c) =>
      cell(`font-size:13px;line-height:18px;color:${look.muted};padding:0;`, c)
    ),
  ].join("");
  const logo = look.logo
    ? `<td valign="middle" style="padding:0 16px 0 0;border-right:2px solid ${look.rule};"><img src="${esc(look.logo.url)}" width="${look.logo.width}" height="${look.logo.height}" alt="${esc(look.brand)}" style="display:block;border:0;outline:none;text-decoration:none;width:${look.logo.width}px;height:${look.logo.height}px;"></td><td width="16" style="width:16px;font-size:0;line-height:0;">&nbsp;</td>`
    : "";
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;max-width:600px;"><tr>${logo}<td valign="middle" style="padding:0;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">${rows}</table></td></tr></table>`;
};

/** The logo's size in a signature: 48px tall, at most 160 wide. */
export const signatureLogoSize = (
  naturalWidth: number,
  naturalHeight: number
): { height: number; width: number } => {
  const HEIGHT = 48;
  const MAX_WIDTH = 160;
  const ratio = naturalHeight > 0 ? naturalWidth / naturalHeight : 1;
  const width = Math.min(MAX_WIDTH, Math.round(HEIGHT * ratio));
  return { height: Math.round(width / ratio), width };
};

/** The same signature as plain text, for clients that paste without HTML. */
export const signatureText = (fields: SignatureFields): string =>
  [
    fields.name,
    fields.title,
    fields.phone,
    fields.email,
    shownSite(fields.website.trim()),
  ]
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
