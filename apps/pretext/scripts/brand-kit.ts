import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

import { type KitShadows, shadowCss } from "../../../config/kitShadows.ts";
import { type KitLogo, syncLogos } from "./kitLogos.ts";
import { DEFAULT_SPACING, tokenDefinitions, tokenize } from "./kitTokens.ts";
import { oklchPaints } from "./oklch.ts";

const feed = "https://www.dallaspeters.com/api/brand-kits?docs=components";
const stylesheet = "brand/pretext-kit.css";
const token = /var\(\s*--kit-([\w-]+),\s*(#[\da-f]{3,8}|oklch\([^)]*\))\s*\)/gi;
const primaryRing =
  /color-mix\(in oklch, var\(--color-primary\) ([\d.]+)%, transparent\)/;
// The feed also embeds copies of the primary button in card and panel footers.
const legacyPrimaryHover =
  /(--(?:button-primary|card-sign-in-to-pretext__footer-1|panel-(?:primary|workspace-panel)__footer-1)-hover-background:) var\(--color-info\);/g;
const fontFamily = /--[\w-]+-font-family:\s*([^;]+);/g;
// A kit typeface variable with its stack as fallback (config/typefaceBinding.ts).
const fontToken = /var\(\s*--kit-font-([\w-]+),\s*([^()]+?)\s*\)/g;
const zeroLength = /(?<![\w.-])0px\b/g;

// The public component export carries stable palette IDs. These are the
// corresponding names in the Pretex[t] palette.
const paletteNames: Record<string, string> = {
  "1cvj5cy": "error",
  "1krkxs8": "warning",
  "17e2dceb-2877-475d-a85c-c2a066a2bded": "disabled-border",
  "18u0jwu": "muted-ink",
  "74mwyq": "info",
  "b71e03ee-dca0-448c-804e-7eb0e3e2a769": "neutral",
  field: "field",
  hnp52d: "primary",
  hqrhrk: "surface",
  hz1nhj: "mint",
  l6h2ze: "ink",
  uv4dhm: "green",
  xoaop8: "background",
  yr89bp: "border",
};
const savedSheet = new URL("../public/brand/pretext-kit.css", import.meta.url);
const firstRule = /^\.([\w-]+)\s*\{([^}]+)\}/;
const declaration = /(--[\w-]+):\s*([^;]+);/g;

// The export names each variant separately. The interactive components share
// a property namespace and select variants with BEM modifiers.
const aliases: Record<string, string> = {
  "button-primary": "button",
  "button-primary-diasabled": "button--disabled",
  "buttonGroup-article-actions": "button-group",
  "card-sign-in-to-pretext": "card--sign-in",
  "group-list-item": "list-item",
  "input-enter-you-email-address": "input--email",
  "input-enter-your-password": "input--password",
  "menu-dropdown-menu": "menu",
  "panel-workspace-panel": "panel--workspace",
  "textarea-enter-your-message": "textarea",
  "upload-files": "upload",
};

const componentParts: Record<string, Record<string, string>> = {
  dialog: {},
  "group-list-item": {
    "item-1": "list-item__label",
    "item-1__icon": "list-item__icon",
    "item-2": "list-item__text",
    "item-3": "list-item__divider",
  },
  "panel-workspace-panel": {
    "body-1": "panel__progress",
    "body-1__fill": "panel__fill",
    "body-1__label": "panel__progress-label",
    "body-1__track": "panel__track",
    "header-1": "panel__count",
    "header-1__icon": "panel__count-icon",
    "hide-1": "panel__toggle",
    "hide-1__icon": "panel__toggle-icon",
  },
};

// The block a component's parts are styled within, when it is wider than the
// component's own class. The kit draws its panel parts (the toggle, the count,
// the progress bar) only on the workspace panel, but every panel has them:
// scoped to .panel--workspace, a plain panel's toggle kept the app's padding.
const partScopes: Record<string, string> = {
  "panel-workspace-panel": "panel",
};

function appClass(name: string) {
  if (aliases[name]) {
    return aliases[name];
  }
  const [family, ...parts] = name.split("-");
  const variant = parts.join("-");
  return variant && variant !== "primary" ? `${family}--${variant}` : family;
}

const componentSelectors: Record<string, string> = {
  button: ':root .button:where(:not([class*="button--"]))',
  "button--disabled": ":root .button--disabled.button",
  menu: ":root .menu:not(.menu--icon), :root .menu__popup",
  select: ":root .select, :root .select__list",
};

// These form fields use the email variant's kit typography and paints.
const formFieldVariants = [
  "input--email",
  "input--password",
  "input--text-field",
];
const formFieldProperties = new Set([
  "--input-background",
  "--input-color",
  "--input-hover-background",
  "--input-focus-color",
  "--input-font-family",
  "--input-font-size",
  "--input-font-weight",
  "--input-line-height",
  "--input-padding",
]);

const dialogDefaults: Record<string, string> = {
  "--dialog-border": "1px solid var(--color-border)",
  "--dialog-shadow":
    "0 12px 32px color-mix(in oklch, var(--color-ink) 20%, transparent)",
};

function componentProperties(
  name: string,
  local: string,
  family: string,
  block: string
) {
  const transparentCard =
    local === "card--no-border" || local.startsWith("card--border-left-");
  const properties: string[] = [];
  const sharedField: string[] = [];
  for (const [, key, value] of block.matchAll(declaration)) {
    const property = key.replace(`--${name}-`, `--${family}-`);
    if (value.trim() === "none" && dialogDefaults[property]) {
      properties.push(`  ${property}: ${dialogDefaults[property]};`);
      continue;
    }
    if (property === "--card-background" || property === "--panel-background") {
      properties.push(
        `  ${property}: ${transparentCard ? "transparent" : "var(--color-surface)"};`
      );
      continue;
    }
    const line = `  ${property}: ${value.replaceAll(`var(--${name}-`, `var(--${family}-`)};`;
    if (
      formFieldVariants.includes(local) &&
      formFieldProperties.has(property)
    ) {
      if (local === "input--email") {
        sharedField.push(line);
      }
    } else {
      properties.push(line);
    }
  }
  return { properties, sharedField };
}

const labelRule = /^:root \.(?:badge|tag)\b/;
const controlKeys = [
  ["size", /--button-font-size:\s*([^;]+);/],
  ["weight", /--button-font-weight:\s*([^;]+);/],
] as const;

/**
 * The main button's size and weight as --control-font-*, for controls the
 * app draws itself (button-group items, the top bar's buttons), so every
 * control matches the kit's buttons.
 */
const labelKeys = [
  ["size", /--tag-font-size:\s*([^;]+);/],
  ["weight", /--tag-font-weight:\s*([^;]+);/],
] as const;

/**
 * The size and weight most of the kit's tags use, as --status-font-*, for
 * status labels the app draws itself (a paper's relevance score).
 */
function labelType(rules: readonly string[]) {
  const tags = rules.filter((rule) => rule.startsWith(":root .tag--"));
  return labelKeys.flatMap(([name, key]) => {
    const counts = new Map<string, number>();
    for (const tag of tags) {
      const value = tag.match(key)?.[1];
      if (value) {
        counts.set(value, (counts.get(value) ?? 0) + 1);
      }
    }
    const value = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
    return value ? [`  --status-font-${name}: ${value};`] : [];
  });
}

function controlType(rules: readonly string[]) {
  // The rule itself, not its :hover companion, which is pushed first.
  const button = rules.find((rule) =>
    rule.startsWith(`${componentSelectors.button} {`)
  );
  return controlKeys.flatMap(([name, key]) => {
    const value = button?.match(key)?.[1];
    return value ? [`  --control-font-${name}: ${value};`] : [];
  });
}

const bodyKeys = [
  ["size", /--text-font-size:\s*([^;]+);/],
  ["weight", /--text-font-weight:\s*([^;]+);/],
  ["line-height", /--text-line-height:\s*([^;]+);/],
] as const;

/**
 * The kit's Body text style as --body-font-*, for running text the app sets
 * itself (the setup chat, the ask bar's answers), so it reads like every
 * other paragraph on the site.
 */
function bodyType(rules: readonly string[]) {
  const body = rules.find((rule) => rule.startsWith(":root .text--body {"));
  return bodyKeys.flatMap(([name, key]) => {
    const value = body?.match(key)?.[1];
    return value ? [`  --body-font-${name}: ${value};`] : [];
  });
}

/** The font-family value the given rules set most often. */
function mostUsedFace(rules: readonly string[]) {
  const faces = new Map<string, number>();
  for (const [, face] of rules.join("\n").matchAll(fontFamily)) {
    faces.set(face, (faces.get(face) ?? 0) + 1);
  }
  return [...faces].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/** The app's body text reads --color-muted, the kit's Ink by an older name. */
const mutedAlias = (palette: Map<string, string>) =>
  !palette.has("--color-muted") && palette.has("--color-ink")
    ? ["  --color-muted: var(--color-ink);"]
    : [];

export function brandStyles(
  sources: string[],
  fonts: string[],
  /** The kit's spacing steps in px (its type scale), when the feed sends them. */
  spacing: number[] = DEFAULT_SPACING,
  /** The kit's shadows as :root declarations (config/kitShadows.ts). */
  shadows: string[] = []
) {
  const palette = new Map<string, string>();
  const rules: string[] = [];
  let ring = "oklch(from var(--color-primary) l c h / 48%)";
  for (const source of sources) {
    const bound = source
      .replace(fontToken, (_match, id: string, stack: string) => {
        const key = `--font-${id}`;
        palette.set(key, stack);
        return `var(${key})`;
      })
      .replace(token, (_match, id: string, value: string) => {
        const key = `--color-${paletteNames[id] ?? id}`;
        palette.set(key, oklchPaints(value));
        return `var(${key})`;
      });
    let css = oklchPaints(bound)
      .replace(zeroLength, "0")
      .replace(
        legacyPrimaryHover,
        "$1 oklch(from var(--color-primary) calc(l + 0.08) c h);"
      );
    if (css.startsWith(".button-primary {")) {
      const opacity = primaryRing.exec(css)?.[1];
      if (opacity) {
        ring = `oklch(from var(--color-primary) l c h / ${opacity}%)`;
        css = css.replace(primaryRing, "var(--color-primary-ring)");
      }
    }
    const match = firstRule.exec(css);
    if (!match) {
      throw new Error("Unrecognised brand-kit CSS export");
    }
    const [, name, block] = match;
    const local = appClass(name);
    const [family] = local.split("--");
    const { properties, sharedField } = componentProperties(
      name,
      local,
      family,
      block
    );
    if (sharedField.length) {
      const fields = formFieldVariants
        .map((variant) => `:root .${variant}`)
        .join(", ");
      rules.push(`${fields} {\n${sharedField.join("\n")}\n}`);
    }
    const selector = componentSelectors[local] ?? `:root .${local}`;
    if (
      family === "button" &&
      block.includes(`--${name}-hover-border-color:`)
    ) {
      rules.push(
        `${selector}:hover:not(:disabled) { border-color: var(--button-hover-border-color); }`
      );
    }
    // Consume the authored child styles for the actual interactive parts.
    const parts = componentParts[name];
    if (parts) {
      const scoped = css.replace(/\.[\w-]+/g, (original) => {
        const part = original.slice(name.length + 3);
        const target = parts[part];
        return target ? `.${target}` : original;
      });
      rules.push(`@scope (.${partScopes[name] ?? local}) {\n${scoped}\n}`);
    }
    rules.push(`${selector} {\n${properties.join("\n")}\n}`);
  }
  const colors = Array.from(palette, ([key, value]) => `  ${key}: ${value};`);
  // Only colors go to --kit-*; fonts have their own --font-* names.
  // The kit's own values under a second name, which the dark theme leaves
  // alone, for the parts that stay light in both themes (the top bar).
  colors.push(
    ...Array.from(palette)
      .filter(([key]) => key.startsWith("--color-"))
      .map(
        ([key, value]) => `  ${key.replace("--color-", "--kit-")}: ${value};`
      )
  );
  colors.push(`  --color-primary-ring: ${ring};`);
  colors.push(...mutedAlias(palette));
  // The face most of the kit's components use, for the app's own text; and
  // the one its badges and tags use, for status labels the app draws itself.
  const primary = mostUsedFace(rules);
  if (primary) {
    colors.push(`  --font-primary: ${primary};`);
  }
  colors.push(...controlType(rules), ...labelType(rules), ...bodyType(rules));
  const label = mostUsedFace(rules.filter((rule) => labelRule.test(rule)));
  if (label) {
    colors.push(`  --font-label: ${label};`);
  }
  // The app's type and spacing tokens; every size below is written in them,
  // or in rem: the kit's px never reach the stylesheet (kitTokens.ts).
  colors.push(...tokenDefinitions(spacing), ...shadows);
  const imports = fonts.map((url) => `@import url(${JSON.stringify(url)});`);
  return [
    "/* Generated from the Pretex[t] brand kit. */",
    ...imports,
    tokenize(
      [`:root {\n${colors.join("\n")}\n}`, ...rules].join("\n"),
      spacing
    ),
    "",
  ].join("\n");
}

/**
 * The Pretex[t] kit as the app's stylesheet, built from the live feed, and
 * the kit's SVG logos for the app's <Logo> (scripts/kitLogos.ts).
 */
export async function liveStyles(
  feedKey = process.env.DOCS_FEED_KEY
): Promise<{ css: string; logos: KitLogo[] }> {
  // The feed is not public (it carries the kit under NDA): send its key.
  const response = await fetch(feed, {
    headers: { "x-docs-feed-key": feedKey ?? "" },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new Error(`Brand kit returned HTTP ${response.status}`);
  }
  const { kits } = (await response.json()) as {
    kits: {
      slug: string;
      fonts: string[];
      components: { source: { css: string } }[];
      logos?: KitLogo[];
      shadows?: KitShadows | null;
      spacing?: number[];
    }[];
  };
  // "pretex-t" until the feed's slug change (config/docsSite.ts) is live.
  const kit = kits.find(
    ({ slug }) => slug === "pretext" || slug === "pretex-t"
  );
  if (!kit?.components.length) {
    throw new Error("Pretex[t] is missing from the component feed");
  }
  const spacing = kit.spacing?.filter((n) => n > 0);
  const css = brandStyles(
    kit.components.map(({ source }) => source.css),
    kit.fonts,
    spacing?.length ? spacing : DEFAULT_SPACING,
    shadowCss(kit.shadows ?? null)
  );
  return { css, logos: kit.logos ?? [] };
}

/**
 * The kit for the dev server and the build. `feedKey` comes from the env
 * files (vite.config.ts): Vite does not put .env.local into process.env, and
 * without the key the feed answers 401 and the app silently runs on the
 * saved copy, however stale.
 */
export function pretextBrandKit(feedKey?: string): Plugin {
  let isBuild = false;
  let expires = 0;
  let pending: Promise<void> | undefined;
  async function refresh() {
    try {
      const { css, logos } = await liveStyles(
        feedKey || process.env.DOCS_FEED_KEY
      );
      // The logos are their own step: a logo that won't load keeps the
      // saved files and leaves the styles synced.
      await syncLogos(logos).catch((error) =>
        console.warn("Using saved Pretex[t] logos.", error)
      );
      const revision = createHash("sha256").update(css).digest("hex");
      const marker = `/* Brand kit revision: ${revision} */`;
      const saved = await readFile(savedSheet, "utf8").catch(() => "");
      if (!saved.startsWith(marker)) {
        await writeFile(savedSheet, `${marker}\n${css}`);
      }
      expires = Date.now() + 300_000;
    } catch (error) {
      // A complete snapshot ships with the app for offline development.
      await readFile(savedSheet, "utf8");
      console.warn("Using saved Pretex[t] component styles.", error);
      expires = Date.now() + 30_000;
    }
  }
  function load() {
    if (Date.now() < expires) {
      return Promise.resolve();
    }
    pending ??= refresh().finally(() => {
      pending = undefined;
    });
    return pending;
  }
  return {
    async buildStart() {
      if (isBuild) {
        await load();
      }
    },
    configResolved(config) {
      isBuild = config.command === "build";
    },
    configureServer(server) {
      server.middlewares.use(`/${stylesheet}`, async (req, res, next) => {
        try {
          // Hot updates should serve the file just saved in the editor.
          if (
            !new URL(req.url ?? "/", "http://localhost").searchParams.has("t")
          ) {
            await load();
          }
          res.setHeader("Content-Type", "text/css");
          res.setHeader("Cache-Control", "no-cache");
          next();
        } catch (error) {
          next(error);
        }
      });
    },
    hotUpdate({ file, timestamp }) {
      if (
        this.environment.name === "client" &&
        file === fileURLToPath(savedSheet)
      ) {
        const path = `/${stylesheet}`;
        this.environment.hot.send({
          type: "update",
          updates: [
            { acceptedPath: path, path, timestamp, type: "css-update" },
          ],
        });
        return [];
      }
    },
    name: "pretext-brand-kit",
    transformIndexHtml() {
      // A build reads the kit live through api/brand-kit.ts, so a kit change
      // needs no deploy; the dev server already reloads it above.
      const href = isBuild ? "/api/brand-kit" : `/${stylesheet}`;
      return [{ attrs: { href, rel: "stylesheet" }, tag: "link" }];
    },
  };
}
