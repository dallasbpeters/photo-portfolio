import { describe, expect, it } from "vitest";
import {
  joinReact,
  pageFiles,
  reactBlock,
  reactSection,
  withoutCode,
  withReact,
} from "../../scripts/docs-framer-react.mjs";
import {
  withCompiledIds,
  withOwnIds,
  withUsedColors,
} from "../../scripts/docs-framer-read.mjs";

/**
 * The code on a Framer page is the plain React version: these check the words
 * and the files around it, and how the Framer project is read for it.
 */

const card = {
  files: [
    { name: "Card.tsx", src: 'import "./Card.css";' },
    { name: "Card.css", src: ".card { border: 1px solid; }" },
    { name: "Badge.tsx", src: "export const Badge = () => null;" },
    { name: "tokens.css", src: ":root {}" },
  ],
  isDefault: false,
  name: "Card",
  notes: ["The search button, which only works in Framer."],
  overrides: [],
  packages: ["framer-motion"],
  props: [
    { fallback: '"A"', name: "tone", note: "", type: '"A" | "B"' },
    { fallback: "", name: "link", note: "Opens {this}", type: "string" },
  ],
};

const tilt = {
  files: [{ name: "Tilt.tsx", src: 'el.closest("[data-layer=Card]")' }],
  isDefault: false,
  name: "withTilt",
  notes: [],
  overrides: ["withTilt"],
  packages: [],
  props: [],
};

const FILES_LINE = /^ {2}const files = .*$/m;
const COMMENT = /^\s*\/\/|\/\*/m;

describe("reactBlock", () => {
  it("says how to use the files, what they need and what is left out", () => {
    const block = reactBlock(card);
    expect(block).toContain('import { Card } from "./Card";');
    expect(block).toContain("the styles and the component inside it");
    expect(block).toContain("npm install framer-motion");
    expect(block).toContain("- The search button, which only works in Framer.");
  });

  it("keeps a pipe or a brace in a prop from breaking the page", () => {
    const block = reactBlock(card);
    expect(block).toContain('| `tone` | `"A" \\| "B"` | `"A"` |');
    expect(block).toContain("Opens \\{this\\}");
  });

  it("shows how to wrap a component with an override", () => {
    const block = reactBlock(tilt);
    expect(block).toContain("const Wrapped = withTilt(YourComponent);");
    expect(block).toContain("`data-layer` attribute");
  });
});

describe("withReact", () => {
  it("adds a code section to a page that has none, once", () => {
    const once = withReact("Words by hand.\n", card);
    expect(once.startsWith("Words by hand.")).toBe(true);
    expect(pageFiles(once)).toEqual(card.files);
    expect(withReact(once, card)).toBe(once);
  });

  it("changes only the code and its words when the component changes", () => {
    const page = `${withReact("Words by hand.\n", card)}\nMore words.\n`;
    const next = withReact(page, { ...card, packages: [] });
    expect(next).toContain("Words by hand.");
    expect(next).toContain("More words.");
    expect(next).not.toContain("npm install");
  });

  it("has no comments of its own, which Mintlify would move and break the page", () => {
    const page = withReact("Words by hand.\n", card);
    const code = page
      .slice(page.indexOf("export const ComponentCode"))
      .replace(FILES_LINE, "");
    expect(code).toContain("downloadAll");
    expect(code).not.toMatch(COMMENT);
  });
});

describe("withoutCode", () => {
  const words = "---\ntitle: Card\n---\n\n## Settings\n\nWritten by hand.\n";

  it("takes the code out and keeps the words", () => {
    const page = withReact(words, card);
    expect(pageFiles(page)).not.toBeNull();
    expect(withoutCode(page)).toBe(words);
  });

  it("keeps a section that comes after the code", () => {
    const [section, code] = reactSection(card).split("\n\nexport const ");
    const page = `${words}\n${section}\n\n## Notes\n\nMore.\n\nexport const ${code}\n`;
    expect(withoutCode(page)).toBe(`${words}\n## Notes\n\nMore.\n`);
  });

  it("leaves a page with no code as it is", () => {
    expect(withoutCode(words)).toBe(words);
  });
});

describe("joinReact", () => {
  it("puts each file's own code first and shared files in once", () => {
    const both = joinReact([
      card,
      { ...tilt, files: [...tilt.files, card.files[3]] },
    ]);
    expect(both.files.map((file: { name: string }) => file.name)).toEqual([
      "Card.tsx",
      "Tilt.tsx",
      "Card.css",
      "Badge.tsx",
      "tokens.css",
    ]);
    expect(both.packages).toEqual(["framer-motion"]);
  });
});

describe("withCompiledIds", () => {
  it("turns a synced field's id into the one the compiled code uses", () => {
    const source =
      'export default x;a(C,{OUUaHHpjh:{preventLocalization:true,title:"Slug",type:"string"},QwLp1sZnG:{defaultValue:"",title:"Slug",type:"string"},iOq3hB9Kv:{title:"Name",type:"string"}})';
    const collection = {
      fields: [
        { id: "fldName", name: "Name", type: "string" },
        { id: "fldSlug", name: "Slug", type: "string" },
      ],
      id: "c",
      items: [{ id: "i", slug: "one", values: { fldName: "N", fldSlug: "S" } }],
      name: "Cards",
    };
    const read = withCompiledIds(collection, source);
    expect(read.fields.map((field: { id: string }) => field.id)).toEqual([
      "iOq3hB9Kv",
      "QwLp1sZnG",
    ]);
    expect(read.items[0].values).toEqual({ iOq3hB9Kv: "N", QwLp1sZnG: "S" });
  });
});

describe("withCompiledIds on an option field", () => {
  it("goes by the ids Framer filters and sorts by, and lists their names", () => {
    const source =
      'export default x;a(C,{M26ayohN9:{options:["M1Em1b","M4XCaH"],optionTitles:["About","Use Case"],title:"Type",type:l.Enum}})';
    const row = (id: string, value: string) => ({
      id,
      slug: id,
      values: { fldType: value },
    });
    const read = withCompiledIds(
      {
        fields: [{ id: "fldType", name: "Type", type: "enum" }],
        id: "c",
        items: [row("a", "About"), row("b", "M4XCaH")],
        name: "Content",
      },
      source
    );
    expect(read.fields[0].cases).toEqual({
      M1Em1b: "About",
      M4XCaH: "Use Case",
    });
    expect(
      read.items.map((item: { values: Record<string, string> }) => item.values)
    ).toEqual([{ M26ayohN9: "M1Em1b" }, { M26ayohN9: "M4XCaH" }]);
  });
});

describe("withOwnIds", () => {
  it("turns a referenced item's slug into its id, per collection", () => {
    const [features] = withOwnIds([
      {
        fields: [{ collectionId: "k", id: "f", name: "Category", type: "ref" }],
        id: "c",
        items: [{ id: "M1", slug: "chat", values: { f: ["search", "gone"] } }],
        name: "Features",
      },
      {
        fields: [],
        id: "k",
        items: [{ id: "M2", slug: "search", values: {} }],
        name: "Category",
      },
    ]);
    expect(features.items[0].values).toEqual({ f: ["M2", "gone"] });
  });
});

describe("withUsedColors", () => {
  it("adds a color that is in use but missing from the list", () => {
    const id = "9a9c080e-0000-4000-8000-000000000000";
    const source = `var(--token-${id}, rgb(1, 2, 3)) /* {"name":"Info"} */`;
    const known = [{ id: "a", light: "red", name: "Red" }];
    const all = withUsedColors(known, [source, source]);
    expect(all).toEqual([
      ...known,
      { id, light: "rgb(1, 2, 3)", name: "Info" },
    ]);
  });
});
