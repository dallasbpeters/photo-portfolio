/**
 * The Unruly Authors brand kit as the app's stylesheet, from the kit's
 * component feed (the same feed the docs and Pretext read). Each kit
 * component keeps its own class (.button-primary, .input-primary, …), its
 * look in custom properties at the top of the rule, and the app puts those
 * classes on its own elements. The app's CSS holds layout only, so a
 * change in the kit is a change in the app.
 *
 * Pure: no fetching, no Node or browser globals, so the route that serves
 * it live (app/api/brand-kit) and the build that saves a copy
 * (scripts/sync-kit.ts) share it.
 */

import { DEFAULT_SPACING, spacingTokens, tokenize } from "./kitTokens.ts";

export interface FeedKit {
  components: { source: { className?: string; css: string } }[];
  fonts: string[];
  logos?: { label: string; url: string }[];
  name: string;
  slug: string;
  /** The kit's spacing steps in px (its type scale's spacing). */
  spacing?: number[];
  /** The kit's typefaces by role, each with its stylesheet. */
  typefaces?: { css: string | null; role: string; stack: string }[];
  updatedAt?: string;
}

export const KIT_SLUG = "unruly-authors";
export const FEED =
  "https://www.dallaspeters.com/api/brand-kits?docs=components";

const HEADLINE_ROLE = /headline|heading|display/i;
const BODY_ROLE = /body|text/i;
const PAINT = /var\(--kit-([\w-]+),\s*(#[0-9a-f]{3,8})\)/gi;
const FACE = (name: string) => new RegExp(`--${name}-font-family:\\s*([^;]+);`);

/** A component's font stack, by its class, if the kit has the component. */
const faceOf = (kit: FeedKit, className: string) => {
  const component = kit.components.find(
    (c) => c.source.className === className
  );
  return component?.source.css.match(FACE(className))?.[1]?.trim();
};

export const kitCss = (kit: FeedKit): string => {
  const paints = new Map<string, string>();
  for (const { source } of kit.components) {
    for (const [, id, value] of source.css.matchAll(PAINT)) {
      if (id && value) {
        paints.set(id, value);
      }
    }
  }
  // The kit's own typefaces first: its headline and body faces, by role.
  // Without them, the faces its text style and button are set in.
  const typeface = (roles: RegExp) =>
    kit.typefaces?.find((t) => roles.test(t.role));
  const headline = typeface(HEADLINE_ROLE);
  const body = typeface(BODY_ROLE);
  const display = headline?.stack ?? faceOf(kit, "text-primary");
  const text = body?.stack ?? faceOf(kit, "button-primary");
  const faceSheets = (kit.typefaces ?? []).flatMap((t) =>
    t.css ? [t.css] : []
  );
  const spacing = kit.spacing?.filter((n) => n > 0).length
    ? (kit.spacing ?? []).filter((n) => n > 0)
    : DEFAULT_SPACING;
  const root = [
    ...[...paints].map(([id, value]) => `  --kit-${id}: ${value};`),
    ...spacingTokens(spacing),
    ...(display ? [`  --kit-font-display: ${display};`] : []),
    ...(text ? [`  --kit-font-text: ${text};`] : []),
  ];
  return [
    `/* Generated from the ${kit.name} brand kit${kit.updatedAt ? `, ${kit.updatedAt}` : ""}. Do not edit. */`,
    ...[...new Set([...faceSheets, ...kit.fonts])].map(
      (url) => `@import url(${JSON.stringify(url)});`
    ),
    `:root {\n${root.join("\n")}\n}`,
    ...kit.components.map(({ source }) => tokenize(source.css.trim(), spacing)),
    "",
  ].join("\n");
};

/** The Unruly Authors kit from the feed's answer, or an error saying why. */
export const kitFrom = (body: unknown): FeedKit => {
  const kits = (body as { kits?: FeedKit[] } | null)?.kits ?? [];
  const kit = kits.find((k) => k.slug === KIT_SLUG);
  if (!kit?.components.length) {
    throw new Error(
      "The Unruly Authors kit is missing from the component feed"
    );
  }
  return kit;
};

export type LogoRole = "main" | "light" | "avatar" | "icon";

const LIGHT = /\blight\b/i;
const AVATAR = /\bavatar\b/i;
const ICON = /\bicon\b/i;
const NOT_MAIN = /\b(light|avatar|icon)\b/i;

/**
 * The kit's logos by the job each does, from their labels: "Light" for a
 * light ground, "Avatar" and "Icon" for a square; the main logo is the first
 * that is none of those.
 */
export const kitLogos = (kit: FeedKit): Partial<Record<LogoRole, string>> => {
  const logos = kit.logos ?? [];
  const named = (word: RegExp) => logos.find((l) => word.test(l.label))?.url;
  return {
    avatar: named(AVATAR),
    icon: named(ICON),
    light: named(LIGHT),
    main: logos.find((l) => !NOT_MAIN.test(l.label))?.url ?? logos[0]?.url,
  };
};

/** The kit's main logo. */
export const kitLogo = (kit: FeedKit): string | null =>
  kitLogos(kit).main ?? null;
