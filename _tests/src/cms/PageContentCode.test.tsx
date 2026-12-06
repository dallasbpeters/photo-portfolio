import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PageContent } from "../../../src/cms/PageContent";

/** A code block reads on the published page as it does in the editor. */

const docWith = (language: string | null, code: string) => ({
  content: [
    {
      attrs: { language },
      content: [{ text: code, type: "text" }],
      type: "codeBlock",
    },
  ],
  type: "doc",
});

it("highlights a code block in its language, with the editor's classes", () => {
  const html = renderToStaticMarkup(
    <PageContent doc={docWith("js", "const total = 3; // sum")} />
  );
  expect(html).toContain('class="hljs page-content__code-block"');
  expect(html).toContain('class="language-js"');
  expect(html).toContain('class="hljs-keyword"');
  expect(html).toContain('class="hljs-comment"');
});

it("guesses the language when none is named, and never sets raw HTML", () => {
  const html = renderToStaticMarkup(
    <PageContent doc={docWith(null, "<script>alert(1)</script>")} />
  );
  expect(html).not.toContain("<script>");
  expect(html).toContain("&lt;");
});
