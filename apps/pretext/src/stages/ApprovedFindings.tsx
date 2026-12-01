import StarIcon from "@hugeicons-pro/core-stroke-sharp/StarIcon";
import ThumbsDownIcon from "@hugeicons-pro/core-stroke-sharp/ThumbsDownIcon";
import ThumbsUpIcon from "@hugeicons-pro/core-stroke-sharp/ThumbsUpIcon";
import { useState } from "react";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import { Glyph } from "./Glyph";
import { Provenance } from "./Provenance";
import { resultById } from "./studyData";
import { findingOrigin, type StudyState } from "./useStudy";
import "./ApprovedFindings.css";

const SENTENCE_BREAK = /(?<=[.!?])\s+(?=[A-Z(])/;

/** A finding's opening sentence, as its title. */
const headline = (text: string) => text.split(SENTENCE_BREAK)[0] ?? text;

type Rating = "up" | "down";

/** Helpful or not, for the AI that drafted it. One tap, one toggle. */
function Feedback({ title }: { title: string }) {
  const { toast } = useToast();
  const [rating, setRating] = useState<Rating | null>(null);
  const rate = (next: Rating) => {
    const value = rating === next ? null : next;
    setRating(value);
    if (value) {
      toast(
        value === "up"
          ? "Thanks. Marked as a helpful draft."
          : "Thanks. Marked as a draft that needed work."
      );
    }
  };
  return (
    <span className="approved-finding__feedback">
      <Text as="span" variant="small">
        Helpful?
      </Text>
      <Button
        aria-label={`Helpful draft: ${title}`}
        aria-pressed={rating === "up"}
        leadingIcon={<Glyph icon={ThumbsUpIcon} />}
        onClick={() => rate("up")}
        title="Helpful draft"
        variant="no-border-text"
      />
      <Button
        aria-label={`Draft needed work: ${title}`}
        aria-pressed={rating === "down"}
        leadingIcon={<Glyph icon={ThumbsDownIcon} />}
        onClick={() => rate("down")}
        title="Draft needed work"
        variant="no-border-text"
      />
    </span>
  );
}

/**
 * The approved findings, each a short title over one line of detail: which
 * table it comes from and whether it is Key (searched for the Discussion)
 * or approved for the Results only. Each says it was drafted by AI and
 * takes a quick rating.
 */
export function ApprovedFindings({ state }: { state: StudyState }) {
  const approved = state.findings.filter(
    (f) => f.status === "approved" && !state.excluded.includes(f.resultId)
  );
  if (!approved.length) {
    return <Text variant="small">No approved findings yet.</Text>;
  }
  return (
    <ul className="approved-findings">
      {approved.map((f) => {
        const row = resultById.get(f.resultId);
        const source = state.resultLabels[f.resultId] || row?.label;
        const key = f.key !== false;
        const title = headline(f.text);
        return (
          <li className="approved-finding" key={f.id}>
            <Text as="p" className="approved-finding__title">
              {title}
            </Text>
            <span className="approved-finding__meta">
              {key ? (
                <Badge
                  icon={StarIcon}
                  title="Key finding: searched in the literature for the Discussion"
                  variant="info"
                >
                  Key
                </Badge>
              ) : (
                <Badge
                  icon={null}
                  title="Approved for the Results section only"
                  variant="optional"
                >
                  Results only
                </Badge>
              )}
              {source ? (
                <Text as="span" variant="small">
                  {source}
                </Text>
              ) : null}
            </span>
            <span className="approved-finding__meta">
              <Provenance origin={findingOrigin(f)} />
              <Feedback title={title} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
