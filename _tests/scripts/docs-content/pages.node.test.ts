import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  rowsOf,
  toCsv,
  toMarkdown,
  toXlsx,
} from "../../../scripts/docs-content/files.mjs";
import {
  contentGroup,
  contentPages,
} from "../../../scripts/docs-content/pages.mjs";

/**
 * The site content pages are written from one JSON file. These check that the
 * pages in the repo match it, and that every download holds all of the text.
 */

const ROOT = path.resolve(import.meta.dirname, "../../..");
const FOLDER = path.join(ROOT, "docs/components-site/site-content");
const COMMENT_LINE = /^\s*(\/\/|\/\*)/m;

const read = (name: string) =>
  JSON.parse(
    readFileSync(path.join(ROOT, "scripts/docs-content", name), "utf8")
  );
const content = read("site-content.json");
const pages = contentPages(content, read("columns.json"));

const smallContent = {
  pages: [
    {
      group: "Home",
      name: "Home",
      path: "/",
      sections: [
        {
          fields: { body: 'One "quoted" line,\nand a second', linkText: "Go" },
          items: [{ points: ["First", "Second"], title: "< 10 & more" }],
          name: "Hero",
        },
      ],
      seo: { description: "About it", title: "Home | viaskai" },
      slug: "home",
    },
  ],
  site: "https://example.com",
};

describe("the content pages", () => {
  it("match site-content.json", () => {
    const written = readdirSync(FOLDER, { recursive: true })
      .map(String)
      .filter((name) => name.endsWith(".mdx"));
    expect(written.sort()).toEqual(pages.map(([name]) => name).sort());
    for (const [name, text] of pages) {
      expect(readFileSync(path.join(FOLDER, name), "utf8")).toBe(text);
    }
  });

  it("are all in the menu", () => {
    const config = JSON.parse(
      readFileSync(path.join(ROOT, "docs/components-site/docs.json"), "utf8")
    );
    const [start, group] = config.navigation.pages;
    expect(start).toEqual({ group: "Intro", pages: ["start"] });
    expect(group).toEqual(contentGroup(content));
  });

  it("have no comment in the download widget, which breaks the page", () => {
    const [, overview] = pages[0];
    expect(overview.split("export const SiteContentFiles")[1]).not.toMatch(
      COMMENT_LINE
    );
  });

  it("keep signs that mean something in MDX as text", () => {
    const [, [, home]] = contentPages(smallContent);
    expect(home).toContain("&lt; 10 &amp; more");
    expect(home).toContain("• First<br />• Second");
  });
});

describe("the downloads", () => {
  it("have a row for each piece of text", () => {
    expect(rowsOf(smallContent.pages)).toEqual([
      ["Home", "/", "Hero", "", "Body", 'One "quoted" line,\nand a second'],
      ["Home", "/", "Hero", "", "Link text", "Go"],
      ["Home", "/", "Hero", "1", "Points", "First\nSecond"],
      ["Home", "/", "Hero", "1", "Title", "< 10 & more"],
      ["Home", "/", "Search and sharing", "", "Description", "About it"],
      ["Home", "/", "Search and sharing", "", "Title", "Home | viaskai"],
    ]);
  });

  it("quote commas, quotes and line breaks in the CSV", () => {
    expect(toCsv(smallContent)).toContain(
      'Hero,,Body,"One ""quoted"" line,\nand a second"\r\n'
    );
  });

  it("hold every page's text in the Markdown and the spreadsheet", () => {
    const markdown = toMarkdown(content);
    const sheet = Buffer.concat(toXlsx(content)).toString("utf8");
    for (const page of content.pages) {
      expect(markdown).toContain(`# ${page.name}`);
      expect(sheet).toContain(page.path);
    }
    expect(sheet.startsWith("PK")).toBe(true);
  });
});
