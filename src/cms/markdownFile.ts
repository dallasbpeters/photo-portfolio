import type { Editor } from "@tiptap/react";
import { marked, type Tokens } from "marked";
import { UPLOAD_TYPES, uploadTypeOf } from "../../config/uploads.js";

/**
 * A Markdown file put into a page becomes the page's own text: headings,
 * lists, links, quotes and code blocks, each as the editor's own block. It is
 * read in the browser and never uploaded, because the page holds the words,
 * not the file.
 *
 * The HTML marked makes goes through the editor's schema, so anything the
 * editor has no block for (a <script>, an iframe) is dropped, not kept.
 */

const MARKDOWN_ENDING = /\.(md|markdown|mdown|mkd)$/i;

/** What the file picker offers for Markdown. */
export const MARKDOWN_ACCEPT = ".md,.markdown,text/markdown";

/** Whether a file is Markdown, by its type or, when it has none, its name. */
export const isMarkdownFile = (file: File): boolean =>
  file.type === "text/markdown" ||
  file.type === "text/x-markdown" ||
  MARKDOWN_ENDING.test(file.name);

/** Front matter (--- … --- at the top), which is settings, not text. */
const FRONT_MATTER = /^---\r?\n[\s\S]*?\r?\n---\r?\n/;

/**
 * Markdown as HTML the editor can read.
 *
 * A page has headings at two levels (H2 and H3), under the title the page
 * prints itself. So the file's top heading level becomes H2 and every level
 * under it H3: "# Setup / ## Steps" reads as it did, one step down.
 */
export const markdownToHtml = (markdown: string): string => {
  const tokens = marked.lexer(markdown.replace(FRONT_MATTER, ""), {
    gfm: true,
  });
  const depths = tokens
    .filter((token) => token.type === "heading")
    .map((token) => (token as Tokens.Heading).depth);
  const top = Math.min(...depths);
  marked.walkTokens(tokens, (token) => {
    if (token.type === "heading") {
      const heading = token as Tokens.Heading;
      heading.depth = heading.depth === top ? 2 : 3;
    }
  });
  return marked.parser(tokens, { gfm: true });
};

/** Reads the file and puts its text in the page at the caret. */
export const insertMarkdownFile = async (
  editor: Editor,
  file: File
): Promise<void> => {
  const html = markdownToHtml(await file.text());
  editor.chain().focus().insertContent(html).run();
};

/** The files a page takes when dropped or pasted: pictures, clips, Markdown. */
export const takePageFiles = (list: FileList | null | undefined): File[] =>
  [...(list ?? [])].filter(
    (file) =>
      isMarkdownFile(file) ||
      (UPLOAD_TYPES as readonly string[]).includes(uploadTypeOf(file))
  );
