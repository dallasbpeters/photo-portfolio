import { Card } from "../kit/Card";
import { Text } from "../kit/Text";
import type { Paper } from "./studyData";
import "./PaperInsight.css";

/** When the demo's screening notes were written; shown as their timestamp. */
const GENERATED = "2026-11-19T17:20:00Z";
const SENTENCE_END = /(?<=[.!?])\s+/;
const TRAILING_STOP = /\.$/;
/** A capital then a lowercase letter: an ordinary word, safe to lowercase. */
const PLAIN_WORD = /^[A-Z][a-z]/;

const stamp = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  month: "short",
  year: "numeric",
});

/** The demo's screening notes for a paper, written from its own abstract. */
export function paperInsight(paper: Paper, scopeName: string) {
  const [excerpt = paper.abstract] = paper.abstract.split(SENTENCE_END);
  const partial = paper.score < 0.9;
  const clause = excerpt.replace(TRAILING_STOP, "");
  const reported = PLAIN_WORD.test(clause)
    ? `${clause.charAt(0).toLowerCase()}${clause.slice(1)}`
    : clause;
  return {
    caution: partial
      ? `The abstract covers only part of “${scopeName}”: check the population and outcome against your finding before you shortlist it.`
      : null,
    excerpt,
    why: `This ${paper.journal || "paper"} record reports ${reported}, which falls within the scope of “${scopeName}”. It scored ${paper.score.toFixed(2)} for relevance against the finding's title, abstract and MeSH terms.`,
  };
}

/** Excerpt, reason and any caution: what a reviewer reads before deciding. */
export function PaperInsight({
  paper,
  scopeName,
}: {
  paper: Paper;
  scopeName: string;
}) {
  if (paper.manual || !paper.abstract) {
    return null;
  }
  const { caution, excerpt, why } = paperInsight(paper, scopeName);
  const when = stamp.format(new Date(GENERATED));
  return (
    <div className="paper-insight">
      <figure className="paper-insight__excerpt">
        <Text as="span" variant="small">
          Preliminary exact abstract excerpt
        </Text>
        <blockquote>
          <Text variant="body-serif">“{excerpt}”</Text>
        </blockquote>
        <Text as="figcaption" variant="small">
          Extracted {when}
        </Text>
      </figure>
      <Card
        className="paper-insight__note"
        title="Why this was recommended"
        variant="border-left-primary"
      >
        {why}
        <Text className="paper-insight__when" variant="small">
          Generated {when}
        </Text>
      </Card>
      {caution ? (
        <Card
          className="paper-insight__note"
          title="Caution"
          variant="border-left-warning"
        >
          {caution}
          <Text className="paper-insight__when" variant="small">
            Generated {when}
          </Text>
        </Card>
      ) : null}
    </div>
  );
}
