import { expect, it } from "vitest";
import { svgToComponent } from "../../../../../apps/unruly/src/lib/svgToJsx";

/** A kit's logo as a React component: attributes React's way. */

const make = (inner: string) =>
  svgToComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">${inner}</svg>`,
    { from: "a kit", name: "Logo" }
  );

it("writes a style attribute as an object, not text", () => {
  const out = make(
    `<path d="M0 0" style="mix-blend-mode: multiply; fill-opacity:0.5"/>`
  );
  expect(out).toContain(
    `style={{"mixBlendMode":"multiply","fillOpacity":"0.5"}}`
  );
  expect(out).not.toContain('style="');
});

it("keeps other attributes in React's names", () => {
  expect(make(`<path d="M0 0" fill-rule="evenodd"/>`)).toContain(
    'fillRule="evenodd"'
  );
});
