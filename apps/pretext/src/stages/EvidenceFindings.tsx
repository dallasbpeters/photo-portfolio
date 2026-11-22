import AiSparklesIcon from "@hugeicons-pro/core-stroke-sharp/AiSparklesIcon";
import StarIcon from "@hugeicons-pro/core-stroke-sharp/StarIcon";
import { useState } from "react";
import { Accordion } from "../kit/Accordion";
import { Badge } from "../kit/Badge";
import { Card } from "../kit/Card";
import { Link } from "../kit/Link";
import { Panel } from "../kit/Panel";
import { Tabs } from "../kit/Tabs";
import { Text } from "../kit/Text";
import { projectPath } from "../navigation";
import { BackgroundTopicList } from "./BackgroundTopicList";
import { raEvidence } from "./raEvidence";
import { resultById, resultCategoryLabels } from "./studyData";
import type { StudyState, UpdateStudy } from "./useStudy";
import "./EvidenceFindings.css";

export function evidenceFindings(state: StudyState) {
  return state.findings
    .filter(
      (f) => f.status === "approved" && !state.excluded.includes(f.resultId)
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
        rationale: reference?.text === f.text ? reference.rationale : undefined,
        score: reference?.score,
        search:
          reference && "search" in reference ? reference.search : undefined,
        title: row?.title ?? f.text,
      };
    });
}
export type Finding = ReturnType<typeof evidenceFindings>[number];

function searchSummary(finding: Finding) {
  if (!finding.search) {
    return "Not searched yet";
  }
  if (finding.search.results === null) {
    return "Has search · Has shortlisted papers";
  }
  return `${finding.search.results} results · ${finding.search.shortlisted} shortlisted`;
}

function Star() {
  return (
    <span aria-hidden="true" className="evidence-star">
      ★
    </span>
  );
}
function Dot({ shortlist = false }: { shortlist?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={
        shortlist ? "evidence-dot evidence-dot--shortlist" : "evidence-dot"
      }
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
  const [collapsedId, setCollapsedId] = useState("");
  const index = (
    <div className="evidence-list">
      <SearchLegend />
      {findings.length ? (
        <Accordion
          className="finding-index"
          items={findings.map((f) => ({
            details: (
              <div className="evidence-list">
                <Text variant="small">{f.group}</Text>
                {f.score !== undefined && (
                  <span>
                    <Star /> {f.score}
                  </span>
                )}
                <Text variant="small">{searchSummary(f)}</Text>
              </div>
            ),
            title: f.title,
            value: f.id,
          }))}
          onValueChange={([id]) => {
            if (id) {
              setCollapsedId("");
              onSelect(id);
            } else {
              setCollapsedId(active);
            }
          }}
          value={active && collapsedId !== active ? [active] : []}
        />
      ) : (
        <Text variant="small">No approved findings yet.</Text>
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
              label: (
                <>
                  Background ({screening.state.backgroundTopics.length})
                  {screening.state.backgroundTopics.some(
                    (topic) => !topic.accepted
                  ) && (
                    <span aria-hidden="true" className="evidence-pending-dot" />
                  )}
                </>
              ),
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
          <Link href={projectPath(project, "results")}>
            Review results and approve a finding
          </Link>
        }
        title="No key findings yet"
      />
    );
  }
  return (
    <article aria-label="Key finding" className="evidence-detail">
      <Text variant="section-heading">
        <Star /> Key Finding
      </Text>
      <Text as="h1" variant="h4">
        {finding.label ? `${finding.label}: ` : ""}
        {finding.title}
      </Text>
      <FindingBody finding={finding} />
    </article>
  );
}

export function FindingBody({ finding }: { finding: Finding }) {
  return (
    <>
      <div className="evidence-badges">
        <Badge variant="success">Approved</Badge>
        {finding.ai === true && (
          <Badge aria-label="AI generated" variant="ai" />
        )}
        <Badge icon={StarIcon} variant="info">
          Key
        </Badge>
        {finding.ai === true && (
          <Badge icon={AiSparklesIcon} variant="optional">
            Descriptive
          </Badge>
        )}
      </div>
      {finding.generatedAt !== undefined && (
        <Text variant="small">
          Generated{" "}
          <time dateTime={finding.generatedAt}>
            {dateFormat.format(new Date(finding.generatedAt))}
          </time>
        </Text>
      )}
      {finding.text.split("\n\n").map((paragraph) => (
        <Text key={paragraph}>{paragraph}</Text>
      ))}
      {finding.rationale !== undefined && (
        <Card title="Rationale">{finding.rationale}</Card>
      )}
    </>
  );
}
