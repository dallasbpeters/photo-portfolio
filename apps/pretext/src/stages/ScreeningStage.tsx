import BookmarkAdd01Icon from "@hugeicons-pro/core-stroke-sharp/BookmarkAdd01Icon";
import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import FileDownloadIcon from "@hugeicons-pro/core-stroke-sharp/FileDownloadIcon";
import FilterIcon from "@hugeicons-pro/core-stroke-sharp/FilterIcon";
import InfoIcon from "@hugeicons-pro/core-stroke-sharp/InfoIcon";
import Search01Icon from "@hugeicons-pro/core-stroke-sharp/Search01Icon";
import Tick02Icon from "@hugeicons-pro/core-stroke-sharp/Tick02Icon";
import Undo02Icon from "@hugeicons-pro/core-stroke-sharp/Undo02Icon";
import ViewIcon from "@hugeicons-pro/core-stroke-sharp/ViewIcon";
import { useState } from "react";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { ButtonGroup, ButtonGroupItem } from "../kit/ButtonGroup";
import { Card } from "../kit/Card";
import { Input } from "../kit/Input";
import { Tag } from "../kit/Tag";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import { Tooltip } from "../kit/Tooltip";
import posthog from "../posthog";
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
  onStatus,
}: {
  foundBy: number;
  paper: Paper;
  scopeName: string;
  status: PaperStatus;
  onStatus: (next: PaperStatus, message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const percent = Math.round(paper.score * 100);
  return (
    <li>
      <Card aria-label={paper.title}>
        <div className="screening__paper">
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
            {/* One bar across: where it stands and how well it matches,
                then which search found it, at the far end. */}
            <div className="screening__meta">
              <Tag variant={status} />
              {paper.aiSuggested ? (
                // The words show beside the robot (Vin #211).
                <Badge
                  title="Suggested by AI from your key findings. A person has not reviewed it yet."
                  variant="ai"
                >
                  Suggested
                </Badge>
              ) : null}
              {!paper.manual && (
                <span className="screening__score">
                  Relevance {paper.score.toFixed(2)}
                  <Tooltip
                    content={`${scoreWord(paper.score)}: ${percent}% similarity to your key findings, from title, abstract and MeSH terms.`}
                  >
                    <Button
                      aria-label="About this relevance score"
                      className="screening__score-info"
                      leadingIcon={<Glyph icon={InfoIcon} />}
                      variant="no-border-text"
                    />
                  </Tooltip>
                </span>
              )}
              {paper.manual ? null : (
                <Text className="screening__found" variant="small">
                  Found by: <Badge variant="optional">Query {foundBy}</Badge>
                </Text>
              )}
            </div>
            <PaperInsight paper={paper} scopeName={scopeName} />
            {/* Kept in the page and opened by height, so it slides open;
                inert while shut, so it isn't reached or read. */}
            {paper.abstract ? (
              <div
                className="screening__abstract-wrap"
                data-open={open ? "" : undefined}
                id={`abstract-${paper.id}`}
                inert={!open}
              >
                <div className="screening__abstract-inner">
                  <Text className="screening__abstract" variant="body-serif">
                    {paper.abstract}
                  </Text>
                </div>
              </div>
            ) : null}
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
                  aria-controls={`abstract-${paper.id}`}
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
        </div>
      </Card>
    </li>
  );
}

/** Why the list is empty, and where to look instead. */
function emptyMessage(query: string, view: string) {
  if (query.trim()) {
    return "No papers match this keyword. Clear the filter to see them all.";
  }
  if (view === "Recommended") {
    return "Pretext recommended none of the papers found. Check All Results: a relevant paper may not have been recommended.";
  }
  if (view === "Shortlisted") {
    return "No papers shortlisted yet. Shortlist the papers you want to read in full.";
  }
  return "No results available.";
}

/** No search yet: what a search does, and one action to run it. */
function SearchStart({
  background,
  scope,
  scopeName,
  state,
  update,
}: {
  background: boolean;
  scope: string;
  scopeName: string;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  /** Searches PubMed for this finding or topic: in the demo, the catalog. */
  const runSearch = () => {
    const statuses = topicStatuses(state, scope);
    const found = paperCatalog(state).filter((p) => !statuses[p.id]);
    update((s) => ({
      ...setTopicStatuses(s, scope, {
        ...topicStatuses(s, scope),
        ...Object.fromEntries(
          found.map((p) => [p.id, "not-reviewed" as const])
        ),
      }),
      searchLog: [
        ...s.searchLog,
        {
          date: new Date().toISOString(),
          query: scopeName,
          records: found.length,
          topic: scopeName,
        },
      ],
    }));
    posthog.capture("literature_search_run", {
      scope_type: background ? "background" : "finding",
    });
    toast(`${found.length} papers found. Shortlist the ones to read in full.`);
  };
  return (
    <Card
      className="screening__start"
      footer={
        <div className="stage-actions stage-actions--start">
          <Button
            leadingIcon={<Glyph icon={Search01Icon} />}
            onClick={runSearch}
          >
            Run literature search
          </Button>
        </div>
      }
      title="No search yet"
    >
      <ol className="screening__steps">
        <li>
          Pretext writes PubMed queries from this{" "}
          {background ? "topic" : "finding"}.
        </li>
        <li>It runs them and screens each paper’s title and abstract.</li>
        <li>You shortlist the papers worth reading in full.</li>
      </ol>
    </Card>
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
  /** Accepts the proposed topic, or declines it, which removes it. */
  const decideTopic = (accept: boolean) => {
    if (!topic) {
      return;
    }
    update((s) => ({
      ...s,
      backgroundTopics: accept
        ? s.backgroundTopics.map((t) =>
            t.id === topic.id ? { ...t, accepted: true } : t
          )
        : s.backgroundTopics.filter((t) => t.id !== topic.id),
    }));
    toast(accept ? `${topic.title} accepted.` : `${topic.title} declined.`);
  };
  const [query, setQuery] = useState("");
  const [view, setView] = useState(resultViews[0]);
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
  // How many each view would show, on its button.
  const viewCounts: Record<string, number> = {
    "All Results": papers.length,
    Recommended: recommendations.length,
    Shortlisted: shortlist.length,
  };
  let results = papers;
  if (view === "Recommended") {
    results = recommendations;
  } else if (view === "Shortlisted") {
    results = shortlist;
  }
  const visible = results
    .filter((paper) => matches(paper, query))
    .sort((a, b) => b.score - a.score);
  const setStatuses = (ids: string[], next: PaperStatus, message: string) => {
    const before = Object.fromEntries(ids.map((id) => [id, statuses[id]]));
    update((s) =>
      setTopicStatuses(s, scope, {
        ...topicStatuses(s, scope),
        ...Object.fromEntries(ids.map((id) => [id, next])),
      })
    );
    if (next === "shortlisted") {
      posthog.capture("paper_shortlisted", {
        paper_count: ids.length,
        scope_type: background ? "background" : "finding",
      });
    }
    toast(message, {
      actionLabel: "Undo",
      onAction: () =>
        update((s) =>
          setTopicStatuses(s, scope, { ...topicStatuses(s, scope), ...before })
        ),
    });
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
          onStatus={(next, message) => setStatuses([p.id], next, message)}
          paper={p}
          scopeName={scopeName}
          status={statuses[p.id]}
        />
      ))}
    </ul>
  );
  const searchable = !(background && topic && !topic.accepted);
  if (!papers.length && searchable) {
    list = (
      <SearchStart
        background={background}
        scope={scope}
        scopeName={scopeName}
        state={state}
        update={update}
      />
    );
  } else if (!visible.length) {
    list = (
      <Text className="screening__empty">{emptyMessage(query, view)}</Text>
    );
  }

  return (
    <div className="screening">
      {background ? (
        <header className="evidence-list">
          <div className="screening__topic-head">
            <Text as="h1" variant="h4">
              {topic?.title ?? "Background topics"}
            </Text>
            {topic && !topic.accepted ? (
              <div className="screening__decide-actions">
                <Button
                  leadingIcon={<Glyph icon={Cancel01Icon} />}
                  onClick={() => decideTopic(false)}
                  variant="ghost-danger"
                >
                  Decline
                </Button>
                <Button
                  leadingIcon={<Glyph icon={Tick02Icon} />}
                  onClick={() => decideTopic(true)}
                >
                  Accept topic
                </Button>
              </div>
            ) : null}
          </div>
          {topic && !topic.accepted ? (
            <Text className="screening__decide-note" variant="small">
              Proposed from your findings. Accept it to search the literature
              for it, or decline to remove it.
            </Text>
          ) : null}
          <Text>{topic?.description}</Text>
        </header>
      ) : (
        <EvidenceDetail finding={finding} project={project} />
      )}
      {background && !topic ? (
        <Card title="Search the literature for background">
          <Text>
            Background topics give your Introduction and Discussion context.
            Accept a proposed topic, or add your own, from the list on the left.
            Pretext then searches PubMed for it and lists the papers here for
            you to shortlist or exclude.
          </Text>
        </Card>
      ) : (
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
              </div>
              <ButtonGroup label="Evidence results">
                {resultViews.map((name) => (
                  <ButtonGroupItem
                    aria-pressed={view === name}
                    key={name}
                    onClick={() => setView(name)}
                  >
                    {name} ({viewCounts[name] ?? 0})
                  </ButtonGroupItem>
                ))}
              </ButtonGroup>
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
          {list}
        </section>
      )}
    </div>
  );
}
