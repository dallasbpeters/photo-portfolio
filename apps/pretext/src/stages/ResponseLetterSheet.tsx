import AiMagicIcon from "@hugeicons-pro/core-stroke-sharp/AiMagicIcon";
import Download04Icon from "@hugeicons-pro/core-stroke-sharp/Download04Icon";
import { Fragment, type ReactNode } from "react";
import { Button } from "../kit/Button";
import { Text } from "../kit/Text";
import { downloadText } from "./downloadText";
import { Glyph } from "./Glyph";
import type { ReviewRound } from "./useStudy";
import "./ResponseLetterSheet.css";

type Block =
  | { kind: "para"; text: string }
  | { kind: "meta"; label: string; text: string }
  | { kind: "reviewer"; text: string }
  | { kind: "pair"; label: string; comment: string; response: string }
  | { kind: "signoff"; lines: string[] };

const COMMENT = /^(Comment \d+):\s*([\s\S]*)$/;
const RESPONSE = /^Response:\s*([\s\S]*)$/;
const PARAGRAPH_BREAK = /\n\s*\n/;

/** Reads the letter's plain text back into its parts, so it can be typeset. */
export function letterBlocks(letter: string): Block[] {
  const paras = letter
    .split(PARAGRAPH_BREAK)
    .map((p) => p.trim())
    .filter(Boolean);
  const blocks: Block[] = [];
  for (let i = 0; i < paras.length; i += 1) {
    const para = paras[i];
    const comment = COMMENT.exec(para);
    const response = RESPONSE.exec(paras[i + 1] ?? "");
    if (comment && response) {
      blocks.push({
        comment: comment[2],
        kind: "pair",
        label: comment[1],
        response: response[1],
      });
      i += 1;
    } else if (COMMENT.test(paras[i + 1] ?? "") && !para.includes("\n")) {
      blocks.push({ kind: "reviewer", text: para });
    } else if (para.startsWith("Manuscript: ")) {
      blocks.push({ kind: "meta", label: "Manuscript", text: para.slice(12) });
    } else if (para.includes("\n")) {
      blocks.push({ kind: "signoff", lines: para.split("\n") });
    } else {
      blocks.push({ kind: "para", text: para });
    }
  }
  return blocks;
}

function renderBlock(block: Block): ReactNode {
  switch (block.kind) {
    case "meta":
      return (
        <p className="letter__meta">
          <Text variant="label">{block.label}</Text>
          <Text variant="body-serif">{block.text}</Text>
        </p>
      );
    case "reviewer":
      return (
        <Text as="h4" className="letter__reviewer" variant="section-heading">
          {block.text}
        </Text>
      );
    case "pair":
      return (
        <div className="letter__pair">
          <blockquote className="letter__comment">
            <Text variant="label">{block.label}</Text>
            <Text as="p" variant="body-serif">
              {block.comment}
            </Text>
          </blockquote>
          <div className="letter__response">
            <Text variant="label">Response</Text>
            <Text as="p" variant="body-serif">
              {block.response}
            </Text>
          </div>
        </div>
      );
    case "signoff":
      return (
        <Text as="p" className="letter__signoff" variant="body-serif">
          {block.lines.map((line, n) => (
            <Fragment key={line}>
              {n ? <br /> : null}
              {line}
            </Fragment>
          ))}
        </Text>
      );
    default:
      return (
        <Text as="p" className="letter__para" variant="body-serif">
          {block.text}
        </Text>
      );
  }
}

/** The response letter: title row with its actions, notices, then the page. */
export function ResponseLetterSheet({
  onGenerate,
  ready,
  round,
}: {
  onGenerate: () => void;
  ready: boolean;
  round: ReviewRound;
}) {
  const { letter } = round;
  return (
    <>
      <div className="letter-head">
        <Text as="h3" id="review-letter" variant="h4">
          Response letter
        </Text>
        <div className="stage-actions">
          <Button
            disabled={!ready}
            leadingIcon={<Glyph icon={AiMagicIcon} />}
            onClick={onGenerate}
            variant={letter ? "ghost" : "primary"}
          >
            {letter ? "Regenerate" : "Generate response letter"}
          </Button>
          {letter ? (
            <Button
              disabled={round.letterStale}
              leadingIcon={<Glyph icon={Download04Icon} />}
              onClick={() =>
                downloadText(
                  `response-letter-round-${round.number}.txt`,
                  letter
                )
              }
            >
              Export letter
            </Button>
          ) : null}
        </div>
      </div>
      {letter ? null : (
        <Text variant="small">
          {ready
            ? "Every reply in the letter is approved."
            : "Approve a reply for every comment in the letter, or leave it out, to generate the letter."}
        </Text>
      )}
      {round.letterStale ? (
        <Text role="status" variant="small">
          A reply changed after the letter was generated. Regenerate it before
          exporting.
        </Text>
      ) : null}
      {letter ? (
        <article aria-label="Response letter" className="letter">
          {letterBlocks(letter).map((block, n) => (
            // Blocks are positional; the letter is regenerated whole.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above
            <Fragment key={n}>{renderBlock(block)}</Fragment>
          ))}
        </article>
      ) : null}
    </>
  );
}
