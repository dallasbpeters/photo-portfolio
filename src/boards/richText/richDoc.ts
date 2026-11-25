import {
  type Block,
  blocksOf,
  type Run,
  textOf,
} from "../../../config/richText";

/**
 * A layer's marked text (config/richText.ts) as a TipTap document and back.
 * Paragraphs stay paragraphs; a run of bullet or numbered lines becomes one
 * list; bold, italic and links become marks.
 */

interface Mark {
  attrs?: Record<string, unknown>;
  type: string;
}

export interface DocNode {
  attrs?: Record<string, unknown>;
  content?: DocNode[];
  marks?: Mark[];
  text?: string;
  type: string;
}

const textNode = (r: Run): DocNode | null => {
  if (!r.text) {
    return null;
  }
  const marks: Mark[] = [];
  if (r.bold) {
    marks.push({ type: "bold" });
  }
  if (r.italic) {
    marks.push({ type: "italic" });
  }
  if (r.href) {
    marks.push({ attrs: { href: r.href }, type: "link" });
  }
  return { text: r.text, type: "text", ...(marks.length ? { marks } : {}) };
};

const paragraph = (runs: Run[]): DocNode => {
  const content = runs.map(textNode).filter((n): n is DocNode => n !== null);
  return { type: "paragraph", ...(content.length ? { content } : {}) };
};

/** The stored text as a TipTap document. */
export const docOf = (text: string): DocNode => {
  const content: DocNode[] = [];
  let list = null as DocNode | null;
  for (const b of blocksOf(text)) {
    if (b.kind === "paragraph") {
      list = null;
      content.push(paragraph(b.runs));
      continue;
    }
    const type = b.kind === "bullet" ? "bulletList" : "orderedList";
    if (list?.type !== type) {
      list = {
        type,
        ...(type === "orderedList" ? { attrs: { start: b.number || 1 } } : {}),
        content: [],
      };
      content.push(list);
    }
    list.content?.push({ content: [paragraph(b.runs)], type: "listItem" });
  }
  return { content, type: "doc" };
};

const runsOfNode = (node: DocNode): Run[] => {
  const runs: Run[] = [];
  for (const child of node.content ?? []) {
    if (child.type === "hardBreak") {
      runs.push({ bold: false, href: null, italic: false, text: " " });
      continue;
    }
    if (child.type !== "text") {
      continue;
    }
    const marks = child.marks ?? [];
    const link = marks.find((m) => m.type === "link");
    const next: Run = {
      bold: marks.some((m) => m.type === "bold"),
      href: typeof link?.attrs?.href === "string" ? link.attrs.href : null,
      italic: marks.some((m) => m.type === "italic"),
      text: child.text ?? "",
    };
    const last = runs.at(-1);
    // Neighbours marked alike join, so "**a****b**" never comes out.
    if (
      last &&
      last.bold === next.bold &&
      last.italic === next.italic &&
      last.href === next.href
    ) {
      last.text += next.text;
    } else {
      runs.push(next);
    }
  }
  return runs;
};

/** The paragraphs inside a list item (a nested list flattens into lines). */
const itemBlocks = (
  item: DocNode,
  kind: Block["kind"],
  number: number
): Block[] =>
  (item.content ?? []).flatMap((child, i) => {
    if (child.type === "paragraph") {
      return [
        {
          kind: i === 0 ? kind : "paragraph",
          number,
          runs: runsOfNode(child),
        },
      ];
    }
    return blocksFrom(child);
  });

const blocksFrom = (node: DocNode): Block[] => {
  if (node.type === "paragraph" || node.type === "heading") {
    return [{ kind: "paragraph", number: 0, runs: runsOfNode(node) }];
  }
  if (node.type === "bulletList") {
    return (node.content ?? []).flatMap((item) =>
      itemBlocks(item, "bullet", 0)
    );
  }
  if (node.type === "orderedList") {
    const start = Number(node.attrs?.start) || 1;
    return (node.content ?? []).flatMap((item, i) =>
      itemBlocks(item, "number", start + i)
    );
  }
  return (node.content ?? []).flatMap(blocksFrom);
};

/** A TipTap document as the stored text. */
export const textOfDoc = (doc: DocNode): string =>
  textOf((doc.content ?? []).flatMap(blocksFrom));
