import assert from "node:assert/strict";
import { test } from "node:test";
import { brandStyles } from "./brand-kit.ts";

const INK = /--color-ink: oklch\(/;
const MUTED_INK = /--color-muted-ink: oklch\(/;
const MUTED = /--color-muted: var\(--color-ink\);/;

test("kit palette ids become the kit's own color names", () => {
  const css = brandStyles(
    [
      ".text-body { --text-body-color: var(--kit-l6h2ze, #020402); --text-body-border-color: var(--kit-18u0jwu, #343433); }",
    ],
    []
  );
  assert.match(css, INK);
  assert.match(css, MUTED_INK);
  // The app's body text keeps reading --color-muted, now the kit's Ink.
  assert.match(css, MUTED);
});
