import type { ReactNode } from "react";

/** Marks a citation's start and end once it has been lifted off its own line. */
const MARK = "\u0000";

/*
 * Text extracted from a PDF or web page puts each citation number on a line
 * of its own: "…with aging,\n1\nbut skeletal…". A line holding only numbers
 * (1, 2,3 or 4–6) is a citation; it joins the sentence before it.
 */
const CITATION_LINE =
  /\n[ \t]*(\d{1,3}(?:[ \t]*[,–-][ \t]*\d{1,3})*)[ \t]*(?=\n|$)/g;
/* After a citation, a single line break was only the extraction's: a space. */
const BREAK_AFTER_CITATION = new RegExp(`${MARK}\\n(?!\\n)`, "g");

/** Article text with its citation numbers set as superscripts in the sentence. */
export function ArticleText({ text }: { text: string }) {
  const marked = text
    .replace(CITATION_LINE, `${MARK}$1${MARK}`)
    .replace(BREAK_AFTER_CITATION, `${MARK} `);
  const parts = marked.split(MARK);
  const nodes: ReactNode[] = [];
  let offset = 0;
  for (const [position, part] of parts.entries()) {
    const isCitation = position % 2 === 1;
    nodes.push(
      isCitation ? (
        <sup className="article-text__cite" key={`cite-${offset}`}>
          {part}
        </sup>
      ) : (
        part
      )
    );
    offset += part.length + 1;
  }
  return <>{nodes}</>;
}
