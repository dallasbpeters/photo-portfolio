import { Fragment, type ReactNode } from "react";

/**
 * The written brand guidelines, rendered from the small Markdown subset Claude
 * returns — "## " / "### " headings, "- " bullets, "**bold**" — into plain
 * elements. Nothing is injected as HTML: every piece of text is set as text,
 * so there is nothing to sanitise.
 */

/** `at` is the source line a block or item starts on, which keys it. */
export type GuideBlock =
  | { at: number; kind: "h2" | "h3" | "p"; text: string }
  | { at: number; items: { at: number; text: string }[]; kind: "ul" };

const BULLET = /^[-*]\s+/;
const BOLD = /\*\*(.+?)\*\*/g;

/** The prose split into headings, paragraphs and bullet lists. */
export const guidelineBlocks = (text: string): GuideBlock[] => {
  const blocks: GuideBlock[] = [];
  let para: string[] = [];
  let paraAt = 0;
  let items: { at: number; text: string }[] = [];
  const flushPara = () => {
    if (para.length > 0) {
      blocks.push({ at: paraAt, kind: "p", text: para.join(" ") });
      para = [];
    }
  };
  const flushList = () => {
    const [first] = items;
    if (first) {
      blocks.push({ at: first.at, items, kind: "ul" });
      items = [];
    }
  };
  let at = -1;
  for (const raw of text.replaceAll("\r\n", "\n").split("\n")) {
    at += 1;
    const line = raw.trim();
    if (!line) {
      flushPara();
      flushList();
    } else if (line.startsWith("### ")) {
      flushPara();
      flushList();
      blocks.push({ at, kind: "h3", text: line.slice(4) });
    } else if (line.startsWith("## ")) {
      flushPara();
      flushList();
      blocks.push({ at, kind: "h2", text: line.slice(3) });
    } else if (line.startsWith("# ")) {
      flushPara();
      flushList();
      blocks.push({ at, kind: "h2", text: line.slice(2) });
    } else if (BULLET.test(line)) {
      flushPara();
      items.push({ at, text: line.replace(BULLET, "") });
    } else {
      flushList();
      if (para.length === 0) {
        paraAt = at;
      }
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return blocks;
};

/** A line with **bold** spans turned into <strong>, the rest plain text. */
const inline = (text: string): ReactNode[] => {
  const nodes: ReactNode[] = [];
  // Each part is keyed by where it starts in the source line. The split drops
  // the four "**" characters around a bold span, so they are added back.
  let offset = 0;
  let bold = false;
  for (const part of text.split(BOLD)) {
    nodes.push(
      bold ? (
        <strong key={`b${offset}`}>{part}</strong>
      ) : (
        <Fragment key={`t${offset}`}>{part}</Fragment>
      )
    );
    offset += part.length + (bold ? 4 : 0);
    bold = !bold;
  }
  return nodes;
};

export function GuideProse({ text }: { text: string }) {
  const blocks = guidelineBlocks(text);
  if (blocks.length === 0) {
    return null;
  }
  return (
    <div className="guide-prose">
      {blocks.map((block) => {
        if (block.kind === "ul") {
          return (
            <ul className="guide-prose__list" key={`ul${block.at}`}>
              {block.items.map((item) => (
                <li key={`li${item.at}`}>{inline(item.text)}</li>
              ))}
            </ul>
          );
        }
        if (block.kind === "h2") {
          return (
            <h3 className="guide-subhead" key={`h2${block.at}`}>
              {inline(block.text)}
            </h3>
          );
        }
        if (block.kind === "h3") {
          return (
            <h4 className="guide-prose__subhead" key={`h3${block.at}`}>
              {inline(block.text)}
            </h4>
          );
        }
        return <p key={`p${block.at}`}>{inline(block.text)}</p>;
      })}
    </div>
  );
}
