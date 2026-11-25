import type { ReactNode } from "react";
import {
  type Block,
  blocksOf,
  markerOf,
  type Run,
} from "../../../config/richText";
import "./RichText.css";

/**
 * A text layer's words with their marks shown: bold, italic, links, and
 * lists set with a hanging marker. A line each, as the layer has always been
 * set, so a rich layer and a plain one wrap the same.
 */

const runNode = (r: Run, key: number): ReactNode => {
  let node: ReactNode = r.text;
  if (r.italic) {
    node = <em>{node}</em>;
  }
  if (r.bold) {
    node = <strong>{node}</strong>;
  }
  if (r.href) {
    node = (
      <a href={r.href} rel="noopener noreferrer" target="_blank">
        {node}
      </a>
    );
  }
  return <span key={key}>{node}</span>;
};

const line = (b: Block, i: number) => {
  const words = b.runs.map(runNode);
  if (b.kind === "paragraph") {
    return (
      <span className="rich-words__line" key={i}>
        {words}
        {/* An empty line keeps its height, as it does in a text box. */}
        {b.runs.every((r) => !r.text) ? "​" : null}
      </span>
    );
  }
  return (
    <span className="rich-words__line rich-words__item" key={i}>
      <span aria-hidden className="rich-words__marker">
        {markerOf(b)}
      </span>
      <span>{words}</span>
    </span>
  );
};

export function RichWords({ text }: { text: string }) {
  return <>{blocksOf(text).map(line)}</>;
}
