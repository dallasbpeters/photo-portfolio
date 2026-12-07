import { expect, it } from "vitest";
import { kitCss } from "../../../../../apps/unruly/src/lib/kitCss";
import {
  spacingTokens,
  tokenize,
} from "../../../../../apps/unruly/src/lib/kitTokens";

const ANY_PX = /\dpx/;

/** The kit's spacing reaches the app as tokens, as Pretext's export does. */

it("names each of the kit's spacing steps", () => {
  expect(spacingTokens([8, 12, 24])).toEqual([
    "  --space-1: 0.5rem;",
    "  --space-2: 0.75rem;",
    "  --space-3: 1.5rem;",
  ]);
});

it("puts space on a step in its token, and every other px in rem", () => {
  const css = tokenize(
    ".card { padding: 12px 24px; gap: 13px; margin-top: -12px; border-radius: 6px; font-size: 14px; }",
    [8, 12, 24]
  );
  expect(css).toContain("padding: var(--space-2) var(--space-3);");
  expect(css).toContain("gap: 0.8125rem;");
  expect(css).toContain("margin-top: calc(-1 * var(--space-2));");
  expect(css).toContain("border-radius: 0.375rem;");
  expect(css).toContain("font-size: 0.875rem;");
  expect(css).not.toMatch(ANY_PX);
});

it("writes the steps into the kit stylesheet's root from the feed", () => {
  const css = kitCss({
    components: [{ source: { css: ".button-primary { padding: 8px 16px; }" } }],
    fonts: [],
    name: "Unruly Authors",
    slug: "unruly-authors",
    spacing: [8, 16],
  });
  expect(css).toContain("--space-2: 1rem;");
  expect(css).toContain("padding: var(--space-1) var(--space-2);");
});

it("sets headlines and text in the kit's own typefaces, and loads them", () => {
  const css = kitCss({
    components: [
      {
        source: {
          className: "text-primary",
          css: '.text-primary { --text-primary-font-family: "Bebas Neue", sans-serif; }',
        },
      },
    ],
    fonts: ["https://fonts.example/public-sans.css"],
    name: "Unruly Authors",
    slug: "unruly-authors",
    typefaces: [
      {
        css: "https://api.fontshare.com/oswald.css",
        role: "headline",
        stack: '"Oswald", sans-serif',
      },
      {
        css: "https://fonts.example/public-sans.css",
        role: "body",
        stack: '"Public Sans", sans-serif',
      },
    ],
  });
  expect(css).toContain('--kit-font-display: "Oswald", sans-serif;');
  expect(css).toContain('--kit-font-text: "Public Sans", sans-serif;');
  expect(css).toContain('@import url("https://api.fontshare.com/oswald.css");');
  expect(css.match(/public-sans\.css/g)?.length).toBe(1);
});
