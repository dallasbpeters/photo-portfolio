/**
 * The project's color styles and text styles as one plain stylesheet,
 * `tokens.css`, that every published component imports.
 */
import { kebab, uniqueNames } from "./names.mjs";

const TOKEN = /var\(--token-([\da-f-]{36})(?:,\s*((?:[^()]|\([^()]*\))*))?\)/g;

/** The CSS variable for a color style, such as `--viaskai-ink`. */
export const tokenName = (token) => `--viaskai-${kebab(token.name)}`;

/** Color styles by id. Two that share a name become `info` and `info-2`. */
export const readTokens = (list) => {
  const unique = uniqueNames([], " ");
  return new Map(
    list.map((token) => [token.id, { ...token, name: unique(token.name) }])
  );
};

/** Swaps Framer's token ids for the variables in `tokens.css`. */
export const tokenVars = (text, tokens) =>
  text.replace(/\s*\/\*.*?\*\/\s*$/s, "").replace(TOKEN, (_, id, fallback) => {
    const token = tokens.get(id);
    return token ? `var(${tokenName(token)})` : (fallback ?? "currentColor");
  });

const colorLines = (tokens, theme) =>
  tokens
    .filter((token) => token[theme])
    .map((token) => `  ${tokenName(token)}: ${token[theme]};`)
    .join("\n");

const indent = (text) => text.replace(/^(?=.)/gm, "  ");

export const tokensCss = ({ fontUrls, textCss, tokens }) => {
  const list = [...tokens.values()];
  const dark = colorLines(list, "dark");
  return `/* The colors, fonts and text styles that the viaskai components share. */
${fontUrls.map((url) => `@import url("${url}");`).join("\n")}

:root {
${colorLines(list, "light")}
}

/* Dark mode follows the visitor's system. Set data-theme="light" or
   data-theme="dark" on any element to choose it yourself. */
@media (prefers-color-scheme: dark) {
  :root {
${indent(dark)}
  }
}

[data-theme="light"] {
${colorLines(list, "light")}
}

[data-theme="dark"] {
${dark}
}

${textCss}`;
};
