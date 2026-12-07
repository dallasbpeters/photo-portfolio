import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import {
  FramerFrame,
  framerDocument,
} from "../../../../src/components/review/FramerFrame";

import { FRAMER_IMPORTS } from "../../../../src/components/review/framerRuntime";

const component = {
  name: "Arc",
  props: { label: "</script><b>hi" },
  url: "https://framer.com/m/Arc-1oMe.js",
};

it("draws a Framer component in a sandboxed frame of its own", () => {
  const html = renderToStaticMarkup(
    <FramerFrame component={component} height={100} width={200} />
  );
  expect(html).toContain('sandbox="allow-scripts allow-popups"');
  expect(html).toContain("srcDoc");
});

it("maps the component's imports and keeps its values from closing the script", () => {
  const doc = framerDocument(component);
  expect(doc).toContain('<script type="importmap">');
  expect(doc).toContain(FRAMER_IMPORTS.react);
  expect(doc).toContain("https://framer.com/m/Arc-1oMe.js");
  // The value's "</script>" is escaped, so only the template's own tags close.
  expect(doc.match(/<\/script>/g)).toHaveLength(2);
});

it("counts padding inside a box's size, as Framer sites do", () => {
  // Without it, a card with padding drew wider and taller than its layer,
  // and its right and bottom corners were cut off.
  const doc = framerDocument({
    name: "Circle Expand Card",
    props: {},
    url: "https://framer.com/m/CircleExpandCard-Hwe1Cb.js@3oVhqtycivGXKTvLWUxu",
  });
  expect(doc).toContain("*,*::before,*::after{box-sizing:border-box}");
});
