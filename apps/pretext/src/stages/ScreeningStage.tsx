import BookmarkAdd01Icon from "@hugeicons-pro/core-stroke-sharp/BookmarkAdd01Icon";
import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import CheckListIcon from "@hugeicons-pro/core-stroke-sharp/CheckListIcon";
import FileDownloadIcon from "@hugeicons-pro/core-stroke-sharp/FileDownloadIcon";
import FilterIcon from "@hugeicons-pro/core-stroke-sharp/FilterIcon";
import InfoIcon from "@hugeicons-pro/core-stroke-sharp/InfoIcon";
import Undo02Icon from "@hugeicons-pro/core-stroke-sharp/Undo02Icon";
import ViewIcon from "@hugeicons-pro/core-stroke-sharp/ViewIcon";
import { useState } from "react";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Checkbox } from "../kit/Checkbox";
import { Input } from "../kit/Input";
import { Tabs } from "../kit/Tabs";
import { Tag } from "../kit/Tag";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import { Tooltip } from "../kit/Tooltip";
import type { BackgroundTopic } from "./backgroundTopics";
import { EvidenceDetail, type evidenceFindings } from "./EvidenceFindings";
import { Glyph } from "./Glyph";
import { PaperInsight } from "./PaperInsight";
import type { Paper, PaperStatus } from "./studyData";
import { paperCatalog, setTopicStatuses, topicStatuses } from "./topicEvidence";
import type { StudyState, UpdateStudy } from "./useStudy";
import "./ScreeningStage.css";

const resultViews = ["Recommended", "All Results", "Shortlisted"];

const scoreWord = (score: number) => {
  if (score >= 0.85) {
    return "Strong match";
  }
  if (score >= 0.6) {
    return "Partial match";
  }
  return "Weak match";
};

function matches(paper: Paper, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) {
    return true;
  }
  return [paper.title, paper.authors, paper.journal, paper.abstract]
    .join(" ")
    .toLowerCase()
    .includes(q);
}

function PaperRow({
  foundBy,
  paper,
  scopeName,
  status,
  selected,
  onSelect,
  onStatus,
}: {
  foundBy: number;
  paper: Paper;
  scopeName: string;
  status: PaperStatus;
  selected: boolean;
  onSelect: (on: boolean) => void;
  onStatus: (next: PaperStatus, message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const percent = Math.round(paper.score * 100);
  return (
    <li>
      <Card
        aria-label={paper.title}
        footer={
          <div className="screening__paper-footer">
            <div className="screening__meta">
              <Tag variant={status} />
              {paper.aiSuggested ? (
                <Badge
                  className="screening__ai"
                  title="AI suggested"
                  variant="ai"
                >
                  AI suggested
                </Badge>
              ) : null}
              {!paper.manual && (
                <Tooltip
                  content={`${scoreWord(paper.score)}: ${percent}% similarity to your key findings, from title, abstract and MeSH terms.`}
                >
                  <Button
                    className="screening__score"
                    trailingIcon={<Glyph icon={InfoIcon} />}
                    variant="no-border-text"
                  >
                    Relevance {paper.score.toFixed(2)}
                  </Button>
                </Tooltip>
              )}
            </div>
            <div className="screening__paper-actions">
              {status === "needs-full-text" ? (
                <Button
                  leadingIcon={<Glyph icon={FileDownloadIcon} />}
                  onClick={() =>
                    onStatus(
                      "ready-to-review",
                      "Full text retrieved through the library."
                    )
                  }
                  variant="no-border"
                >
                  Request full text
                </Button>
              ) : null}
              {paper.abstract ? (
                <Button
                  aria-expanded={open}
                  leadingIcon={<Glyph icon={ViewIcon} />}
                  onClick={() => setOpen(!open)}
                  variant="no-border-text"
                >
                  {open ? "Hide abstract" : "View abstract"}
                </Button>
              ) : null}
              {status === "shortlisted" ? null : (
                <Button
                  leadingIcon={<Glyph icon={BookmarkAdd01Icon} />}
                  onClick={() => onStatus("shortlisted", "Paper shortlisted.")}
                  variant="no-border"
                >
                  Shortlist
                </Button>
              )}
              {status === "excluded" ? (
                <Button
                  leadingIcon={<Glyph icon={Undo02Icon} />}
                  onClick={() => onStatus("not-reviewed", "Paper restored.")}
                  variant="no-border"
                >
                  Restore
                </Button>
              ) : (
                <Button
                  leadingIcon={<Glyph icon={Cancel01Icon} />}
                  onClick={() => onStatus("excluded", "Paper excluded.")}
                  variant="no-border-danger"
                >
                  Exclude
                </Button>
              )}
            </div>
          </div>
        }
      >
        <div className="screening__paper" data-selected={selected}>
          <Checkbox
            aria-label={`Select ${paper.title}`}
            checked={selected}
            className="screening__check"
            onCheckedChange={onSelect}
          />
          <div className="screening__paper-body">
            <Button
              aria-expanded={open}
              className="screening__paper-title"
              onClick={() => setOpen(!open)}
              variant="no-border-text"
            >
              <Text as="span" variant="h4">
                {paper.title}
              </Text>
            </Button>
            <Text variant="small">
              {paper.manual
                ? "Added directly"
                : [paper.journal, paper.year, "Journal Article"]
                    .filter(Boolean)
                    .join(" | ")}
            </Text>
            {paper.manual ? null : <Text variant="small">{paper.authors}</Text>}
            {paper.manual ? null : (
              <Text className="screening__found" variant="small">
                Found by: <Badge variant="optional">Query {foundBy}</Badge>
              </Text>
            )}
            <PaperInsight paper={paper} scopeName={scopeName} />
            {open ? (
              <Text className="screening__abstract" variant="body-serif">
                {paper.abstract}
              </Text>
            ) : null}
          </div>
        </div>
      </Card>
    </li>
  );
}

export function ScreeningStage({
  finding,
  scope,
  scopeName,
  background,
  topic,
  project,
  state,
  update,
}: {
  scope: string;
  scopeName: string;
  finding?: ReturnType<typeof evidenceFindings>[number];
  background: boolean;
  topic?: BackgroundTopic;
  project: string;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [view, setView] = useState(resultViews[0]);
  const [selected, setSelected] = useState<string[]>([]);
  const statuses = topicStatuses(state, scope);
  const papers = paperCatalog(state).filter((p) => statuses[p.id]);
  const [loggedQuery, setLoggedQuery] = useState("");
  const logSearch = () => {
    const term = query.trim();
    if (!term || loggedQuery === term + view) {
      return;
    }
    setLoggedQuery(term + view);
    const entry = {
      date: new Date().toISOString(),
      query: term,
      records: visible.length,
      topic: scopeName,
    };
    update((s) => ({ ...s, searchLog: [...s.searchLog, entry] }));
  };
  const recommendations = papers.filter(
    (paper) => paper.aiSuggested && statuses[paper.id] !== "excluded"
  );
  const shortlist = papers.filter(
    (paper) => statuses[paper.id] === "shortlisted"
  );
  let results = papers;
  if (view === "Recommended") {
    results = recommendations;
  } else if (view === "Shortlisted") {
    results = shortlist;
  }
  const visible = results
    .filter((paper) => matches(paper, query))
    .sort((a, b) => b.score - a.score);
  const visibleSelected = selected.filter((id) =>
    visible.some((p) => p.id === id)
  );
  const all = visible.length > 0 && visibleSelected.length === visible.length;
  const some = visibleSelected.length > 0 && !all;
  const count = (s: PaperStatus) =>
    papers.filter((p) => statuses[p.id] === s).length;

  const setStatuses = (ids: string[], next: PaperStatus, message: string) => {
    const before = Object.fromEntries(ids.map((id) => [id, statuses[id]]));
    update((s) =>
      setTopicStatuses(s, scope, {
        ...topicStatuses(s, scope),
        ...Object.fromEntries(ids.map((id) => [id, next])),
      })
    );
    toast(message, {
      actionLabel: "Undo",
      onAction: () =>
        update((s) =>
          setTopicStatuses(s, scope, { ...topicStatuses(s, scope), ...before })
        ),
    });
  };
  const bulk = (next: PaperStatus, verb: string) => {
    const ids = visibleSelected;
    setStatuses(
      ids,
      next,
      `${ids.length} ${ids.length === 1 ? "paper" : "papers"} ${verb}.`
    );
    setSelected([]);
  };
  let list = (
    <ul className="screening__list">
      {visible.map((p) => (
        <PaperRow
          foundBy={Math.max(
            1,
            state.searchLog.filter((e) => e.topic === scopeName).length
          )}
          key={p.id}
          onSelect={(on) =>
            setSelected((prev) =>
              on ? [...prev, p.id] : prev.filter((id) => id !== p.id)
            )
          }
          onStatus={(next, message) => setStatuses([p.id], next, message)}
          paper={p}
          scopeName={scopeName}
          selected={selected.includes(p.id)}
          status={statuses[p.id]}
        />
      ))}
    </ul>
  );
  if (!visible.length) {
    let message = "No results available.";
    if (query.trim()) {
      message = "No papers match this keyword.";
    } else if (view === "Recommended") {
      message = "No recommendations available for this topic.";
    } else if (view === "Shortlisted") {
      message = "No papers shortlisted yet.";
    }
    list = (
      <Text className="screening__empty" variant="small">
        {message}
      </Text>
    );
  }

  return (
    <div className="screening">
      {background ? (
        <header className="evidence-list">
          <Text as="h1" variant="h4">
            {topic?.title ?? "Background topics"}
          </Text>
          <Text>{topic?.description}</Text>
        </header>
      ) : (
        <EvidenceDetail finding={finding} project={project} />
      )}
      <section
        aria-label="Evidence Screening Results"
        className="screening__results"
      >
        <div className="screening__sticky">
          <header className="screening__header">
            <div>
              <Text as="h2" variant="section-heading">
                <Glyph icon={FilterIcon} /> Evidence Screening Results
              </Text>
              <Text variant="small">
                {recommendations.length} Recommendations · {papers.length} All
                Results · {shortlist.length} Shortlisted · {count("excluded")}{" "}
                Excluded
              </Text>
            </div>
            <Tabs
              aria-label="Evidence results"
              onValueChange={setView}
              tabs={resultViews}
              value={view}
            />
          </header>
          <div className="screening__filters">
            <Input
              label="Filter by keyword"
              onBlur={logSearch}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  logSearch();
                }
              }}
              onValueChange={(value) => {
                if (!value.trim()) {
                  logSearch();
                  setLoggedQuery("");
                }
                setQuery(value);
              }}
              placeholder="Filter by keyword…"
              value={query}
              variant="search"
            />
            <Text aria-live="polite" variant="small">
              Showing {visible.length} of {results.length} papers
            </Text>
          </div>
        </div>
        {visibleSelected.length > 0 && (
          <fieldset aria-label="Bulk actions" className="screening__bulk">
            <Checkbox
              checked={all}
              disabled={!visible.length}
              indeterminate={some}
              onCheckedChange={(on) =>
                setSelected(on ? visible.map((p) => p.id) : [])
              }
            >
              {visibleSelected.length
                ? `${visibleSelected.length} selected`
                : `Select all (${visible.length})`}
            </Checkbox>
            <div className="stage-actions">
              <Button
                disabled={!visibleSelected.length}
                leadingIcon={<Glyph icon={BookmarkAdd01Icon} />}
                onClick={() => bulk("shortlisted", "shortlisted")}
                variant="ghost"
              >
                Shortlist
              </Button>
              <Button
                disabled={!visibleSelected.length}
                leadingIcon={<Glyph icon={CheckListIcon} />}
                onClick={() => bulk("reviewed", "marked reviewed")}
                variant="ghost"
              >
                Mark reviewed
              </Button>
              <Button
                disabled={!visibleSelected.length}
                leadingIcon={<Glyph icon={Cancel01Icon} />}
                onClick={() => bulk("excluded", "excluded")}
                variant="no-border-danger"
              >
                Exclude
              </Button>
            </div>
          </fieldset>
        )}
        {list}
      </section>
    </div>
  );
}
