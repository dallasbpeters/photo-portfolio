import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import {
  FRAMER_IMPORTS,
  FramerFrame,
  framerDocument,
} from "../../../../src/components/review/FramerFrame";

const NAMED_FAILURE = /didn't load: \S/;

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

it("says why a component didn't load, not only that it didn't", async () => {
  const frame = document.createElement("iframe");
  frame.srcdoc = framerDocument({
    ...component,
    url: `${location.origin}/no-such-framer-module.js`,
  });
  document.body.append(frame);
  await expect
    .poll(() => frame.contentDocument?.body?.textContent ?? "", {
      timeout: 15_000,
    })
    .toMatch(NAMED_FAILURE);
  frame.remove();
});
