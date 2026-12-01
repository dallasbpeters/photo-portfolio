import AiSparklesIcon from "@hugeicons-pro/core-stroke-sharp/AiSparklesIcon";
import Bookmark02Icon from "@hugeicons-pro/core-stroke-sharp/Bookmark02Icon";
import Search01Icon from "@hugeicons-pro/core-stroke-sharp/Search01Icon";
import StarIcon from "@hugeicons-pro/core-stroke-sharp/StarIcon";
import { useState } from "react";
import { Accordion } from "../kit/Accordion";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Panel } from "../kit/Panel";
import { Tabs } from "../kit/Tabs";
import { Text } from "../kit/Text";
import { go, projectPath } from "../navigation";
import { BackgroundTopicList } from "./BackgroundTopicList";
import { Glyph } from "./Glyph";
import { Provenance } from "./Provenance";
import { raEvidence } from "./raEvidence";
import { resultById, resultCategoryLabels } from "./studyData";
import { topicStatuses } from "./topicEvidence";
import { findingOrigin, type StudyState, type UpdateStudy } from "./useStudy";
import "./EvidenceFindings.css";

export function evidenceFindings(state: StudyState) {
  return state.findings
    .filter(
      (f) =>
        f.status === "approved" &&
        f.key !== false &&
        !state.excluded.includes(f.resultId)
    )
    .map((f) => {
      const row = resultById.get(f.resultId);
      const category = state.resultCategories[f.resultId] ?? row?.category;
      const reference = raEvidence.find(
        (item) => f.id === `seed-finding-ra-${item.table}`
      );
      return {
        ...f,
        ai: Boolean(reference && reference.text === f.text),
        generatedAt:
          reference && "generatedAt" in reference && reference.text === f.text
            ? reference.generatedAt
            : undefined,
        group: category ? resultCategoryLabels[category] : "Other findings",
        label: state.resultLabels[f.resultId] || row?.label,
        origin: findingOrigin(f),
        rationale: reference?.text === f.text ? reference.rationale : undefined,
        score: reference?.score,
        search:
          reference && "search" in reference ? reference.search : undefined,
        title: row?.title ?? f.text,
        ...screeningCounts(state, f.id),
      };
    });
}

/** What screening a finding or topic has had, from the study itself. */
export function screeningCounts(state: StudyState, id: string) {
  const statuses = Object.values(topicStatuses(state, id));
  return {
    papersFound: statuses.length,
    papersShortlisted: statuses.filter((s) => s === "shortlisted").length,
  };
}
export type Finding = ReturnType<typeof evidenceFindings>[number];

/** Search state: the study's own screening, or the seeded figures. */
function searchState(finding: Finding) {
  const seeded = finding.search;
  const results = finding.papersFound || seeded?.results || 0;
  const shortlisted = finding.papersShortlisted || seeded?.shortlisted || 0;
  const searched = finding.papersFound > 0 || Boolean(seeded);
  return {
    hasShortlisted: shortlisted > 0 || seeded?.results === null,
    searched,
    summary: searched
      ? `${results} results • ${shortlisted} shortlisted`
      : "Not searched yet",
  };
}

/** The legend's dots for one finding, shown in its card's header. */
function SearchDots({ finding }: { finding: Finding }) {
  return <ScreeningDots {...searchState(finding)} />;
}

/** "Has search" and "Has shortlisted" as the legend's dots. */
export function ScreeningDots({
  hasShortlisted,
  searched,
}: {
  hasShortlisted: boolean;
  searched: boolean;
}) {
  if (!(searched || hasShortlisted)) {
    return null;
  }
  return (
    <span className="finding-summary__dots">
      {hasShortlisted ? <Dot shortlist /> : null}
      {searched ? <Dot /> : null}
    </span>
  );
}

function Star() {
  return (
    <span aria-hidden="true" className="evidence-star">
      ★
    </span>
  );
}
/** Has search (a magnifier) or has shortlisted (a bookmark): an icon as
 *  well as a color, so the two read apart without color. */
function Dot({ shortlist = false }: { shortlist?: boolean }) {
  return (
    <Glyph
      className={
        shortlist ? "evidence-dot evidence-dot--shortlist" : "evidence-dot"
      }
      icon={shortlist ? Bookmark02Icon : Search01Icon}
    />
  );
}

function SearchLegend() {
  return (
    <div className="evidence-legend">
      <span>
        <Dot /> Has search
      </span>
      <span>
        <Dot shortlist /> Has shortlisted
      </span>
    </div>
  );
}

function FindingSummary({
  active,
  finding,
  onSelect,
}: {
  active: boolean;
  finding: Finding;
  onSelect: () => void;
}) {
  return (
    <li className="finding-summary" data-current={active || undefined}>
      <span className="finding-summary__rating">
        {finding.score === undefined ? null : (
          <span className="finding-summary__score">
            <Star /> {finding.score}
          </span>
        )}
        <SearchDots finding={finding} />
      </span>
      <button
        aria-current={active || undefined}
        className="finding-summary__title"
        onClick={onSelect}
        type="button"
      >
        {finding.title}
      </button>
      <Text className="finding-summary__search" variant="small">
        {searchState(finding).summary}
      </Text>
    </li>
  );
}

export function EvidencePanel({
  findings,
  active,
  onSelect,
  open,
  onOpenChange,
  screening,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  findings: Finding[];
  active: string;
  onSelect: (id: string) => void;
  screening?: {
    state: StudyState;
    update: UpdateStudy;
    background: boolean;
    onBackground: (active: boolean) => void;
    topicId?: string;
    onTopic: (id: string) => void;
  };
}) {
  const index = (
    <div className="evidence-list">
      <SearchLegend />
      {findings.length ? (
        findings.map((f) => (
          <Accordion
            className="finding-group"
            defaultValue={[f.id]}
            items={[
              {
                details: (
                  <ul className="finding-group__items">
                    <FindingSummary
                      active={f.id === active}
                      finding={f}
                      onSelect={() => onSelect(f.id)}
                    />
                  </ul>
                ),
                title: f.group,
                value: f.id,
              },
            ]}
            key={f.id}
          />
        ))
      ) : (
        <div className="evidence-list__empty">
          <Text>
            No Key findings yet. In Results & Findings, approve a finding and
            mark it Key to search the literature for it here.
          </Text>
          <Button
            onClick={() => {
              location.hash = location.hash.replace(EVIDENCE_STEP, "/results");
            }}
            variant="ghost"
          >
            Go to Results & Findings
          </Button>
        </div>
      )}
    </div>
  );
  return (
    <Panel
      className={
        screening
          ? "study-panel evidence-panel evidence-panel--screening"
          : "study-panel evidence-panel"
      }
      onOpenChange={onOpenChange}
      open={open}
      title={screening ? "Evidence screening" : "Key Findings"}
    >
      {screening ? (
        <Tabs
          aria-label="Screening topics"
          onValueChange={(v) => screening.onBackground(v === "background")}
          tabs={[
            {
              label: `Findings (${findings.length})`,
              panel: index,
              value: "findings",
            },
            {
              label: `Background (${screening.state.backgroundTopics.length})`,
              panel: (
                <BackgroundTopicList
                  active={screening.topicId}
                  legend={<SearchLegend />}
                  onSelect={screening.onTopic}
                  state={screening.state}
                  update={screening.update}
                />
              ),
              value: "background",
            },
          ]}
          value={screening.background ? "background" : "findings"}
        />
      ) : (
        index
      )}
    </Panel>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  month: "short",
  timeZone: "UTC",
  timeZoneName: "short",
  year: "numeric",
});

export function EvidenceDetail({
  finding,
  project,
}: {
  finding?: Finding;
  project: string;
}) {
  if (!finding) {
    return (
      <Card
        footer={
          <Button onClick={() => go(projectPath(project, "results"))}>
            Go to Results & Findings
          </Button>
        }
        title="No Key findings yet"
      >
        <Text>
          Only findings that are both approved and marked Key are searched in
          the literature. Approve a finding in Results & Findings, then mark it
          Key.
        </Text>
      </Card>
    );
  }
  return (
    <article aria-label="Key finding" className="evidence-detail">
      <header className="evidence-detail__head">
        <Text variant="section-heading">
          <Star /> Key Finding
        </Text>
        <Text as="h1" variant="h4">
          {finding.label ? `${finding.label}: ` : ""}
          {finding.title}
        </Text>
      </header>
      <FindingBody finding={finding} />
    </article>
  );
}

const EVIDENCE_STEP = /\/evidence$/;

/** Sentence ends: a stop, then space, then a capital or an opening bracket. */
const SENTENCE_BREAK = /(?<=[.!?])\s+(?=[A-Z(])/;
/** Paragraphs with at least this many sentences are broken into points. */
const POINTS_FROM = 3;

const firstSentence = (text: string) => text.split(SENTENCE_BREAK)[0] ?? text;

/**
 * A finding paragraph a reviewer can scan: a long one keeps its first
 * sentence as the lead and lists the rest as points.
 */
function ScannableParagraph({
  split = true,
  text,
}: {
  split?: boolean;
  text: string;
}) {
  const sentences = text.split(SENTENCE_BREAK);
  if (!split || sentences.length < POINTS_FROM) {
    return <Text>{text}</Text>;
  }
  const [lead, ...points] = sentences;
  return (
    <div className="finding-points">
      <Text>{lead}</Text>
      <ul>
        {points.map((point) => (
          <li key={point}>
            <Text as="span">{point}</Text>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A finding: its status and when it was written, its text, then why. Three
 * groups on one rhythm — 8px inside a group, 24px between them — so the
 * spacing says what belongs together.
 */
export function FindingBody({
  finding,
  showDecision = true,
}: {
  finding: Finding;
  /**
   * Approved and Key, as badges. Off where the card already shows the
   * finding's status and its Key control, so neither is said twice.
   */
  showDecision?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const paragraphs = finding.text.split("\n\n");
  // Closed, a finding shows its opening sentence; the rest is one click away.
  const lead = firstSentence(paragraphs[0]);
  const more = paragraphs.length > 1 || lead !== paragraphs[0];
  return (
    <div className="finding-body">
      <div className="finding-body__meta">
        <div className="evidence-badges">
          {showDecision ? (
            <Badge title="Approved in Results & Findings" variant="success">
              Approved
            </Badge>
          ) : null}
          {finding.origin ? <Provenance origin={finding.origin} /> : null}
          {showDecision ? (
            <Badge
              icon={StarIcon}
              title="Key finding: Pretext searches the literature for it, to support the Discussion"
              variant="info"
            >
              Key
            </Badge>
          ) : null}
          {finding.ai === true && (
            <Badge icon={AiSparklesIcon} variant="optional">
              Descriptive
            </Badge>
          )}
        </div>
        {finding.generatedAt !== undefined && (
          <Text variant="small">
            Drafted by AI{" "}
            <time dateTime={finding.generatedAt}>
              {dateFormat.format(new Date(finding.generatedAt))}
            </time>
          </Text>
        )}
      </div>
      <div className="finding-body__text">
        {open ? (
          paragraphs.map((paragraph) => (
            <ScannableParagraph
              key={paragraph}
              // Already in paragraphs, it scans; only one long block is listed.
              split={paragraphs.length === 1}
              text={paragraph}
            />
          ))
        ) : (
          <Text className="finding-body__lead">{lead}</Text>
        )}
        {more ? (
          <Button
            aria-expanded={open}
            className="finding-body__more"
            onClick={() => setOpen(!open)}
            variant="no-border-text"
          >
            {open ? "Show less" : "Show full finding"}
          </Button>
        ) : null}
      </div>
      {finding.rationale !== undefined && (
        <Accordion
          className="finding-body__rationale"
          items={[
            {
              details: <Text>{finding.rationale}</Text>,
              title: "Rationale",
              value: "rationale",
            },
          ]}
        />
      )}
    </div>
  );
}
