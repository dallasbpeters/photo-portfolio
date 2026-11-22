import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import Link01Icon from "@hugeicons-pro/core-stroke-sharp/Link01Icon";
import Link04Icon from "@hugeicons-pro/core-stroke-sharp/Link04Icon";
import Unlink01Icon from "@hugeicons-pro/core-stroke-sharp/Unlink01Icon";
import { useState } from "react";
import { Accordion } from "../kit/Accordion";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Dialog } from "../kit/Dialog";
import { Link } from "../kit/Link";
import { Select } from "../kit/Select";
import { Text } from "../kit/Text";
import { Textarea } from "../kit/Textarea";
import { useToast } from "../kit/Toast";
import { ArticleIntake } from "./ArticleIntake";
import { ArticleText } from "./ArticleText";
import type { ReviewItem } from "./FullTextLibrary";
import { Glyph } from "./Glyph";
import { articleSections } from "./paperReview";
import { sourceSearch } from "./retrieveArticle";

import { type Paper, readerSections } from "./studyData";
import { paperCatalog } from "./topicEvidence";
import {
  approvedFindings,
  type EvidenceLink,
  reviewPapers,
  type StudyState,
  type UpdateStudy,
} from "./useStudy";
import "./FullTextStage.css";

const EXCERPT = 140;

const findingLabel = (state: StudyState, id: string) =>
  state.findings.find((f) => f.id === id)?.text ?? id;

const passageOf = (link: EvidenceLink, state: StudyState) => {
  const paper = paperCatalog(state).find((p) => p.id === link.paperId);
  const section = paper
    ? [
        ...(state.paperPassages[paper.id] ?? []),
        ...articleSections(paper, state),
        ...readerSections(paper),
      ].find((s) => s.id === link.passageId)
    : undefined;
  return { paper, section };
};

function Passage({
  heading,
  id,
  text,
  paper,
  links,
  onLink,
  state,
}: {
  heading: string;
  id: string;
  text: string;
  paper: Paper;
  links: EvidenceLink[];
  state: StudyState;
  onLink: (findingId: string) => void;
}) {
  const keyFindings = approvedFindings(state);
  const [linking, setLinking] = useState(false);
  const [finding, setFinding] = useState<string>(keyFindings[0]?.id ?? "");
  const linked = links.filter((l) => l.passageId === id);
  return (
    <section aria-labelledby={`${id}-h`} className="full-text__passage">
      <Text as="h3" id={`${id}-h`} variant="h4">
        {heading}
      </Text>
      <Text variant="body-serif">
        <ArticleText text={text} />
      </Text>
      <div className="full-text__passage-meta">
        {linked.map((l) => (
          <Badge key={l.id} variant="info">
            Linked: {findingLabel(state, l.findingId)}
          </Badge>
        ))}
        {linking ? (
          <div className="full-text__link-form">
            <Select
              label={`Finding for ${heading} of ${paper.title}`}
              onValueChange={setFinding}
              options={keyFindings.map((f) => ({
                label: f.label,
                value: f.id,
              }))}
              value={finding}
            />
            <Button
              leadingIcon={<Glyph icon={Link01Icon} />}
              onClick={() => {
                onLink(finding);
                setLinking(false);
              }}
            >
              Link passage
            </Button>
            <Button
              leadingIcon={<Glyph icon={Cancel01Icon} />}
              onClick={() => setLinking(false)}
              variant="no-border-text"
            >
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            disabled={!keyFindings.length}
            leadingIcon={<Glyph icon={Link04Icon} />}
            onClick={() => setLinking(true)}
            variant="no-border"
          >
            Link to a finding
          </Button>
        )}
      </div>
    </section>
  );
}

function Reader({
  paper,
  state,
  update,
}: {
  paper: Paper;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const sections = articleSections(paper, state);
  const saved = state.paperPassages[paper.id] ?? [];
  const source = state.paperSources[paper.id];
  const citation = [
    source?.journal || paper.journal,
    source?.published || paper.year,
  ]
    .filter(Boolean)
    .join(" · ");
  const link = (passageId: string, findingId: string) => {
    const exists = state.links.some(
      (l) => l.passageId === passageId && l.findingId === findingId
    );
    if (exists) {
      toast("That passage is already linked to this finding.");
      return;
    }
    const id = crypto.randomUUID();
    update((s) => ({
      ...s,
      links: [...s.links, { findingId, id, paperId: paper.id, passageId }],
    }));
    toast(`Passage linked to “${findingLabel(state, findingId)}”.`, {
      actionLabel: "Undo",
      onAction: () =>
        update((s) => ({ ...s, links: s.links.filter((l) => l.id !== id) })),
    });
  };
  return (
    <article aria-label="Reader" className="full-text__reader">
      <header className="full-text__reader-head">
        <div className="full-text__actions">
          {Boolean(citation) && <Text variant="small">{citation}</Text>}
          {Boolean(paper.manual) && (
            <Badge variant="info">Added directly</Badge>
          )}
        </div>
        <Text as="h1" variant="h3">
          {paper.title}
        </Text>
        {Boolean(source?.authors || paper.authors) && (
          <Text>{source?.authors || paper.authors}</Text>
        )}
        <Link href={source?.url ?? sourceSearch(paper.title)} target="_blank">
          {source?.url ? "View source" : "Find source"}
        </Link>
      </header>
      {!sections.length && (
        <ArticleIntake
          onSave={(value) =>
            update((s) => ({
              ...s,
              paperSources: {
                ...s.paperSources,
                [paper.id]: { ...s.paperSources[paper.id], ...value },
              },
            }))
          }
          paper={paper}
        />
      )}
      {!(paper.manual || source?.text) && sections.length > 0 && (
        <Text variant="small">Sample full text</Text>
      )}
      {[...saved, ...sections].map((s) => (
        <Passage
          heading={s.heading}
          id={s.id}
          key={s.id}
          links={state.links}
          onLink={(findingId) => link(s.id, findingId)}
          paper={paper}
          state={state}
          text={s.text}
        />
      ))}
      <div>
        <Dialog
          cancelLabel="Cancel"
          confirmLabel="Remove paper"
          description={paper.title}
          onConfirm={() => {
            update((s) => ({
              ...s,
              removedReviewPapers: [
                ...new Set([...s.removedReviewPapers, paper.id]),
              ],
            }));
            toast("Paper removed from Full Text Review.", {
              actionLabel: "Undo",
              onAction: () =>
                update((s) => ({
                  ...s,
                  removedReviewPapers: s.removedReviewPapers.filter(
                    (id) => id !== paper.id
                  ),
                })),
            });
          }}
          title="Remove from Full Text Review?"
          trigger={
            <Button variant="no-border-danger">
              Remove from Full Text Review
            </Button>
          }
        />
      </div>
    </article>
  );
}

function LinkedEvidence({
  findingId,
  state,
  update,
}: {
  findingId?: string;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const keyFindings = approvedFindings(state).filter(
    (f) => !findingId || f.id === findingId
  );
  const unlink = (link: EvidenceLink) => {
    update((s) => ({ ...s, links: s.links.filter((l) => l.id !== link.id) }));
    toast("Passage unlinked.", {
      actionLabel: "Undo",
      onAction: () => update((s) => ({ ...s, links: [...s.links, link] })),
    });
  };
  return (
    <section aria-labelledby="linked-evidence" className="full-text__evidence">
      <Text as="h2" id="linked-evidence" variant="h3">
        Linked evidence and interpretation
      </Text>
      <Accordion
        defaultValue={[keyFindings[0]?.id ?? ""]}
        items={keyFindings.map((f) => {
          const links = state.links.filter((l) => l.findingId === f.id);
          return {
            details: (
              <div className="full-text__finding">
                {links.length ? (
                  <ul className="full-text__links">
                    {links.map((l) => {
                      const { paper, section } = passageOf(l, state);
                      const text = section?.text ?? "";
                      const excerpt =
                        text.length > EXCERPT
                          ? `${text.slice(0, EXCERPT)}…`
                          : text;
                      return (
                        <li className="full-text__link" key={l.id}>
                          <Text variant="label">
                            {paper?.title} · {section?.heading}
                          </Text>
                          <Text variant="body-serif">“{excerpt}”</Text>
                          <Button
                            leadingIcon={<Glyph icon={Unlink01Icon} />}
                            onClick={() => unlink(l)}
                            variant="no-border-danger"
                          >
                            Unlink
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <Text variant="small">
                    No passages linked yet. Use “Link to a finding” in the
                    reader.
                  </Text>
                )}
                <Textarea
                  description="How the linked literature supports, qualifies or contradicts this finding."
                  label={`Interpretation: ${f.label}`}
                  onValueChange={(value) =>
                    update((s) => ({
                      ...s,
                      interpretations: { ...s.interpretations, [f.id]: value },
                    }))
                  }
                  placeholder="Draft an interpretation"
                  rows={3}
                  showLabel
                  value={state.interpretations[f.id] ?? ""}
                />
              </div>
            ),
            summary: (
              <Badge variant={links.length ? "provided" : "optional"}>
                {links.length} linked
              </Badge>
            ),
            title: f.label,
            value: f.id,
          };
        })}
        multiple
      />
    </section>
  );
}

export function FullTextStage({
  reviewItem,
  state,
  update,
}: {
  reviewItem: ReviewItem;
  state: StudyState;
  update: UpdateStudy;
}) {
  const list = reviewPapers(state);
  const paper = list.find((p) => p.id === reviewItem.id) ?? list[0];
  const findings = approvedFindings(state);
  const finding = findings.find((f) => f.id === reviewItem.id) ?? findings[0];
  if (reviewItem.tab === "findings") {
    return (
      <div className="full-text">
        {finding ? (
          <LinkedEvidence
            findingId={finding.id}
            key={finding.id}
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
  return (
    <div className="full-text">
      {paper ? (
        <Reader key={paper.id} paper={paper} state={state} update={update} />
      ) : (
        <Card title="No papers to review yet">
          Shortlist a paper in Evidence Screening or use Add paper to begin.
        </Card>
      )}
    </div>
  );
}
