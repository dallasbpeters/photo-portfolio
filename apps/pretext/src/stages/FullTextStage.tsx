import ArrowLeft01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowLeft01Icon";
import Unlink01Icon from "@hugeicons-pro/core-stroke-sharp/Unlink01Icon";
import ViewIcon from "@hugeicons-pro/core-stroke-sharp/ViewIcon";
import { useState } from "react";
import { Accordion } from "../kit/Accordion";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Text } from "../kit/Text";
import { Textarea } from "../kit/Textarea";
import { useToast } from "../kit/Toast";
import { AddReviewPaper } from "./AddReviewPaper";
import { ArticleText } from "./ArticleText";
import type { ReviewItem } from "./FullTextLibrary";
import { Reader } from "./FullTextReader";
import { Glyph } from "./Glyph";
import { ReaderSkeleton, usePapersLoading } from "./PaperSkeleton";
import { articleSections, paperOrigin } from "./paperReview";
import { paperPassagesOf } from "./passages";
import { isGeneratedFinding } from "./raEvidence";
import { StageTip } from "./StudyTips";
import { readerSections } from "./studyData";
import { paperCatalog } from "./topicEvidence";
import {
  approvedFindings,
  type EvidenceLink,
  reviewPapers,
  type StudyState,
  type UpdateStudy,
} from "./useStudy";
import "./FullTextStage.css";

/** This stage's place in the address, swapped to go back a stage. */
const FULL_TEXT_STEP = /\/full-text$/;

const passageOf = (link: EvidenceLink, state: StudyState) => {
  const paper = paperCatalog(state).find((p) => p.id === link.paperId);
  const section = paper
    ? [
        ...paperPassagesOf(paper, state),
        ...articleSections(paper, state),
        ...readerSections(paper),
      ].find((s) => s.id === link.passageId)
    : undefined;
  return { paper, section };
};

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/**
 * One finding's evidence: the passages linked to it, grouped by paper, and
 * its interpretation. One group open at a time, all closed to begin with,
 * so the finding's shape shows before its detail.
 */
/** A sentence end: a stop, a space, then a capital or an opening bracket. */
const SENTENCE_BREAK = /(?<=[.!?])\s+(?=[A-Z(])/;

/**
 * The finding's first sentence as the heading, the rest behind "Show full
 * finding" (Vin #172, as on Evidence Screening).
 */
function FindingLead({ id, text }: { id: string; text: string }) {
  const [open, setOpen] = useState(false);
  const [lead] = text.split(SENTENCE_BREAK);
  const long = lead.length < text.length;
  const shown = open || !long ? text : lead;
  return (
    <div className="full-text__finding-lead">
      <Text as="h1" id={id} variant="h4">
        {shown}
      </Text>
      {long ? (
        <Button
          aria-expanded={open}
          onClick={() => setOpen((on) => !on)}
          variant="no-border-text"
        >
          {open ? "Show less" : "Show full finding"}
        </Button>
      ) : null}
    </div>
  );
}

function LinkedEvidence({
  finding,
  onOpenPaper,
  state,
  update,
}: {
  finding: { id: string; label: string };
  onOpenPaper: (paperId: string) => void;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const links = state.links.filter((l) => l.findingId === finding.id);
  const paperIds = [...new Set(links.map((l) => l.paperId))];
  const interpretation = state.interpretations[finding.id] ?? "";
  const unlink = (link: EvidenceLink) => {
    update((s) => ({ ...s, links: s.links.filter((l) => l.id !== link.id) }));
    toast("Passage unlinked.", {
      actionLabel: "Undo",
      onAction: () => update((s) => ({ ...s, links: [...s.links, link] })),
    });
  };
  const papers = paperIds.map((paperId) => {
    const own = links.filter((l) => l.paperId === paperId);
    const { paper } = passageOf(own[0], state);
    return {
      details: (
        <ul className="full-text__links">
          {own.map((l) => {
            const { section } = passageOf(l, state);
            return (
              <li className="full-text__link" key={l.id}>
                <Text variant="label">{section?.heading ?? "Passage"}</Text>
                <blockquote className="full-text__quote">
                  <Text as="p" variant="body-serif">
                    <ArticleText text={section?.text ?? ""} />
                  </Text>
                </blockquote>
                <div className="full-text__row-actions">
                  <Button
                    leadingIcon={<Glyph icon={ViewIcon} />}
                    onClick={() => onOpenPaper(paperId)}
                    variant="no-border-text"
                  >
                    Open in paper
                  </Button>
                  <Button
                    leadingIcon={<Glyph icon={Unlink01Icon} />}
                    onClick={() => unlink(l)}
                    variant="no-border-danger"
                  >
                    Unlink
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      ),
      summary: (
        <span className="full-text__summary-badges">
          <Badge icon={null} variant="provided">
            {paperOrigin(paper ?? {}, state.paperSources[paperId])}
          </Badge>
          <Badge variant="provided">{plural(own.length, "passage")}</Badge>
        </span>
      ),
      title: paper?.title ?? "Paper",
      value: paperId,
    };
  });
  return (
    <section aria-labelledby="linked-evidence" className="full-text__evidence">
      <header className="full-text__evidence-head">
        <Text variant="small">Key finding</Text>
        <FindingLead id="linked-evidence" text={finding.label} />
        <span className="full-text__summary-badges">
          {isGeneratedFinding({ id: finding.id, text: finding.label }) && (
            <Badge
              title="Drafted by AI from your study results, then approved by you"
              variant="ai"
            />
          )}
          <Badge
            title="You approved it as a Key finding in Results & Findings"
            variant="success"
          >
            Approved by you
          </Badge>
        </span>
        <Text variant="small">
          {plural(links.length, "linked passage")} from{" "}
          {plural(paperIds.length, "paper")}
        </Text>
      </header>
      <StageTip id="full-text-finding">
        Open a paper to check its passages, then write the interpretation: how
        the literature supports, qualifies or contradicts this finding.
      </StageTip>
      {links.length ? null : (
        <Card title="No passages linked yet">
          Open a paper from the Papers tab and select text in it to link it to
          this finding.
        </Card>
      )}
      <Accordion
        defaultValue={[]}
        items={[
          ...papers,
          {
            details: (
              <Textarea
                description="How the linked literature supports, qualifies or contradicts this finding."
                label={`Interpretation: ${finding.label}`}
                onValueChange={(value) =>
                  update((s) => ({
                    ...s,
                    interpretations: {
                      ...s.interpretations,
                      [finding.id]: value,
                    },
                  }))
                }
                placeholder="Draft an interpretation"
                rows={5}
                value={interpretation}
              />
            ),
            summary: (
              <Badge variant={interpretation.trim() ? "provided" : "optional"}>
                {interpretation.trim() ? "Drafted" : "Not started"}
              </Badge>
            ),
            title: "Interpretation",
            value: "interpretation",
          },
        ]}
      />
    </section>
  );
}

export function FullTextStage({
  onReviewItem,
  reviewItem,
  state,
  update,
}: {
  onReviewItem: (item: ReviewItem) => void;
  reviewItem: ReviewItem;
  state: StudyState;
  update: UpdateStudy;
}) {
  const loading = usePapersLoading();
  const list = reviewPapers(state);
  const paper = list.find((p) => p.id === reviewItem.id) ?? list[0];
  const findings = approvedFindings(state);
  const finding = findings.find((f) => f.id === reviewItem.id) ?? findings[0];
  const open = (item: ReviewItem) => {
    onReviewItem(item);
    window.scrollTo({ top: 0 });
  };
  if (reviewItem.tab === "findings") {
    return (
      <div className="full-text">
        {finding ? (
          <LinkedEvidence
            finding={finding}
            key={finding.id}
            onOpenPaper={(id) => open({ id, tab: "papers" })}
            state={state}
            update={update}
          />
        ) : (
          <Card title="No approved findings yet">
            Approve a finding in Results &amp; Findings to link evidence to it.
          </Card>
        )}
      </div>
    );
  }
  if (loading) {
    return (
      <div className="full-text">
        <ReaderSkeleton />
      </div>
    );
  }
  return (
    <div className="full-text">
      {paper ? (
        <Reader
          key={paper.id}
          onOpenFinding={(id) => open({ id, tab: "findings" })}
          paper={paper}
          state={state}
          update={update}
        />
      ) : (
        <Card
          className="full-text__empty"
          footer={
            <div className="stage-actions stage-actions--start">
              <AddReviewPaper
                onAdded={(id) => open({ id, tab: "papers" })}
                primary
                state={state}
                update={update}
              />
              <Button
                leadingIcon={<Glyph icon={ArrowLeft01Icon} />}
                onClick={() => {
                  location.hash = location.hash.replace(
                    FULL_TEXT_STEP,
                    "/evidence"
                  );
                }}
                variant="ghost"
              >
                Go to Evidence Screening
              </Button>
            </div>
          }
          title="No papers to review yet"
        >
          <Text>
            Here you read papers and link their passages to your findings. The
            papers you shortlist in Evidence Screening appear on this step.
          </Text>
          <Text>
            Add a paper by its DOI, PMID or PMCID, from a PDF, or by pasting its
            text. Or go back to Evidence Screening to find and shortlist papers.
          </Text>
        </Card>
      )}
    </div>
  );
}
