import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkFiles } from "../check.mjs";
import { parseCss } from "../css.mjs";
import { convertAll, withoutFormAddress } from "../index.mjs";

/**
 * The converter on two small pieces: `cross.txt` is Framer's own compiled code
 * for the Cross component of the viaskai project (variants, and a border set
 * from its props), and the card below is a code file as Framer holds one.
 */

const CROSS = readFileSync(new URL("cross.txt", import.meta.url), "utf8");

const CARD = `import { addPropertyControls, ControlType, RenderTarget } from "framer"

/**
 * A card.
 * @framerIntrinsicWidth 300
 */
export function Card(props) {
    const { title = "Read", accent, border } = props
    const isCanvas = RenderTarget.current() === RenderTarget.canvas
    return (
        <div style={{ color: accent, ...border, padding: 12 }}>
            {isCanvas ? "On the canvas" : title}
        </div>
    )
}

addPropertyControls(Card, {
    title: { type: ControlType.String, title: "Title", defaultValue: "Read" },
    accent: {
        type: ControlType.Color,
        defaultValue: "var(--token-433c589b-9a73-444f-9939-c004c58abcc4, rgb(13, 35, 189))",
    },
    border: { type: ControlType.Border, defaultValue: { borderWidth: 2 } },
})
`;

/** A tag inside another file: Framer gives it no border there. */
const PAIR = `import Tag from "../Kit/Tag.tsx"

export default function Pair() {
    return <Tag text="One" />
}
`;

const TAG = `import { addPropertyControls, ControlType } from "framer"

export default function Tag({ text, border }) {
    return <span style={{ ...border }}>{text}</span>
}

addPropertyControls(Tag, {
    text: { type: ControlType.String, defaultValue: "Tag" },
    border: { type: ControlType.Border, defaultValue: { borderWidth: 1 } },
})
`;

const tokens = [
  {
    dark: "rgb(120, 140, 255)",
    id: "433c589b-9a73-444f-9939-c004c58abcc4",
    light: "rgb(13, 35, 189)",
    name: "Primary",
  },
  {
    dark: "rgb(20, 20, 20)",
    id: "ba2c5bac-566f-4188-be9f-c11644de84da",
    light: "rgb(241, 238, 231)",
    name: "Surface",
  },
];

const convert = (changes = {}) =>
  convertAll({
    canvas: new Map([["MSvYlz8UG", { name: "Cross", source: CROSS }]]),
    check: checkFiles,
    codeFiles: [{ content: CARD, path: "Cards/Card.tsx" }],
    collections: [],
    modules: {},
    pages: {},
    textNames: {},
    tokens,
    ...changes,
  });

const { failed, made } = await convert();
const source = (key, name) =>
  made.get(key).files.find((file) => file.name === name).src;

test("both convert, type-check and render outside Framer", () => {
  assert.deepEqual([...failed], []);
  assert.deepEqual([...made.keys()].toSorted(), [
    "Cards/Card.tsx",
    "MSvYlz8UG",
  ]);
});

test("nothing of Framer is left in the code", () => {
  for (const { files } of made.values()) {
    for (const { name, src } of files) {
      assert.doesNotMatch(
        src,
        /from "framer"|addPropertyControls|ControlType|RenderTarget|--token-|@framer/,
        name
      );
    }
  }
});

test("a canvas component keeps its variants and its border", () => {
  const css = source("MSvYlz8UG", "Cross.css");
  assert.match(
    css,
    /\.cross\[data-variant="Block"\]::after \{[^}]*border-width/
  );
  assert.match(
    source("MSvYlz8UG", "Cross.tsx"),
    /variant\?: "Cross" \| "Line" \| "Block"/
  );
});

test("Framer's settings become props with the same defaults", () => {
  assert.equal(made.get("Cards/Card.tsx").name, "Card");
  const props = made.get("Cards/Card.tsx").props.map(({ name }) => name);
  assert.deepEqual(props.toSorted(), ["accent", "border", "title"]);
  assert.match(
    source("Cards/Card.tsx", "Card.tsx"),
    /var\(--viaskai-primary\)/
  );
  assert.doesNotMatch(source("Cards/Card.tsx", "Card.tsx"), /On the canvas/);
});

test("the colors come along, light and dark", () => {
  const css = source("MSvYlz8UG", "tokens.css");
  assert.match(css, /--viaskai-primary: rgb\(13, 35, 189\)/);
  assert.match(css, /--viaskai-primary: rgb\(120, 140, 255\)/);
  assert.match(css, /prefers-color-scheme: dark/);
});

test("what it can't convert is named with the reason, never published", async () => {
  const broken = CROSS.replaceAll("motion.div", "MarketplaceThing");
  const result = await convert({
    canvas: new Map([["MSvYlz8UG", { name: "Cross", source: broken }]]),
    codeFiles: [],
  });
  assert.equal(result.made.size, 0);
  assert.equal(typeof result.failed.get("MSvYlz8UG"), "string");
});

test("a component used in another file gets no border it didn't ask for", async () => {
  const result = await convert({
    canvas: new Map(),
    codeFiles: [
      { content: PAIR, path: "Cards/Pair.tsx" },
      { content: TAG, path: "Kit/Tag.tsx" },
    ],
  });
  const [pair] = result.made.get("Cards/Pair.tsx").files;
  assert.match(pair.src, /<Tag text="One" border=\{undefined\} \/>/);
});

test("a copy never sends its form to the site's own address", () => {
  const src = '<Form url="https://formspree.io/f/abc123" />';
  const plain = { files: [{ name: "A.tsx", src: "a" }], notes: [] };
  const { files, notes } = withoutFormAddress({
    files: [{ name: "Banner.tsx", src }],
    notes: ["the search button"],
  });
  assert.equal(files[0].src, '<Form url="" />');
  assert.equal(notes.length, 2);
  assert.deepEqual(withoutFormAddress(plain), plain);
});

test("a rule inside a media query keeps the query", () => {
  const [rule] = parseCss("@media (max-width: 809px) { .a, .b { gap: 4px; } }");
  assert.equal(rule.media, "@media (max-width: 809px)");
  assert.deepEqual(rule.selectors, [".a", ".b"]);
});
