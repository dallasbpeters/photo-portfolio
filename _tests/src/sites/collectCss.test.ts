import { expect, it } from "vitest";
import { collectCss } from "../../../src/sites/collectCss";

it("links a sheet imported from another site instead of failing", () => {
  const blocked = Object.setPrototypeOf(
    {
      href: "https://use.typekit.net/abc.css",
      styleSheet: {
        get cssRules(): never {
          throw new DOMException("Cannot access rules", "SecurityError");
        },
      },
    },
    CSSImportRule.prototype
  );
  const root = document.createElement("div");
  document.body.append(root);
  const sheet = { cssRules: [blocked] } as unknown as CSSStyleSheet;
  const { stylesheets } = collectCss(root, [sheet]);
  expect(stylesheets).toEqual(["https://use.typekit.net/abc.css"]);
  root.remove();
});

it("keeps @container blocks with the rules the page uses", () => {
  const style = document.createElement("style");
  style.textContent =
    "@container stage-card (max-width: 599.98px) { .card-x { color: red } .unused-y { color: blue } }";
  document.head.append(style);
  const root = document.createElement("div");
  root.innerHTML = '<p class="card-x">Hi</p>';
  document.body.append(root);
  const { css } = collectCss(root, [style.sheet as CSSStyleSheet]);
  expect(css).toContain("@container stage-card (max-width: 599.98px)");
  expect(css).toContain(".card-x");
  expect(css).not.toContain(".unused-y");
  root.remove();
  style.remove();
});
