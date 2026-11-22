import BookmarkAdd01Icon from "@hugeicons-pro/core-stroke-sharp/BookmarkAdd01Icon";
import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import CheckListIcon from "@hugeicons-pro/core-stroke-sharp/CheckListIcon";
import FileDownloadIcon from "@hugeicons-pro/core-stroke-sharp/FileDownloadIcon";
import FilterIcon from "@hugeicons-pro/core-stroke-sharp/FilterIcon";
import InfoIcon from "@hugeicons-pro/core-stroke-sharp/InfoIcon";
import Undo02Icon from "@hugeicons-pro/core-stroke-sharp/Undo02Icon";
import { useState } from "react";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Checkbox } from "../kit/Checkbox";
import { Input } from "../kit/Input";
import { Link } from "../kit/Link";
import { ListItem } from "../kit/ListItem";
import { Select } from "../kit/Select";
import { Tag, tagLabel } from "../kit/Tag";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import { Tooltip } from "../kit/Tooltip";
import { projectPath } from "../navigation";
import { Glyph } from "./Glyph";
import { SkeletonRows, useSimulatedLoad } from "./StageParts";
import { type Paper, type PaperStatus, papers } from "./studyData";
import type { StudyState, UpdateStudy } from "./useStudy";
import "./ScreeningStage.css";

const SEARCH_MS = 450;
const STATUSES: PaperStatus[] = [
  "needs-full-text",
  "ready-to-review",
  "not-reviewed",
  "reviewed",
  "shortlisted",
  "excluded",
  "needs-attention",
];
const statusOptions = [
  { label: "All statuses", value: "all" },
  ...STATUSES.map((s) => ({ label: tagLabel(s), value: s })),
];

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
  paper,
  status,
  selected,
  onSelect,
  onStatus,
}: {
  paper: Paper;
  status: PaperStatus;
  selected: boolean;
  onSelect: (on: boolean) => void;
  onStatus: (next: PaperStatus, message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const percent = Math.round(paper.score * 100);
  return (
    <li className="screening__paper" data-selected={selected}>
      <Checkbox
        aria-label={`Select ${paper.title}`}
        checked={selected}
        className="screening__check"
        onCheckedChange={onSelect}
      />
      <div className="screening__paper-body">
        <ListItem
          divider={false}
          icon={null}
          label={paper.title}
          onSelect={() => setOpen(!open)}
        >
          {paper.authors} · {paper.journal} {paper.year}
        </ListItem>
        {open ? (
          <Text className="screening__abstract" variant="body-serif">
            {paper.abstract}
          </Text>
        ) : null}
        <div className="screening__meta">
          <Tag variant={status} />
          {paper.aiSuggested ? <Badge variant="ai">AI suggested</Badge> : null}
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
        </div>
        <div className="stage-actions">
          {status === "needs-full-text" ? (
            <Button
              leadingIcon={<Glyph icon={FileDownloadIcon} />}
              onClick={() =>
                onStatus(
                  "ready-to-review",
                  "Full text retrieved through the library."
                )
              }
              variant="secondary"
            >
              Request full text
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
    </li>
  );
}

export function ScreeningStage({
  project,
  state,
  update,
}: {
  project: string;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [aiOnly, setAiOnly] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const loading = useSimulatedLoad(SEARCH_MS, query);
  const visible = papers
    .filter((p) => matches(p, query))
    .filter((p) => status === "all" || state.paperStatus[p.id] === status)
    .filter((p) => !aiOnly || p.aiSuggested)
    .sort((a, b) => b.score - a.score);
  const visibleSelected = selected.filter((id) =>
    visible.some((p) => p.id === id)
  );
  const all = visible.length > 0 && visibleSelected.length === visible.length;
  const some = visibleSelected.length > 0 && !all;
  const count = (s: PaperStatus) =>
    papers.filter((p) => state.paperStatus[p.id] === s).length;

  const setStatuses = (ids: string[], next: PaperStatus, message: string) => {
    const before = Object.fromEntries(
      ids.map((id) => [id, state.paperStatus[id]])
    );
    update((s) => ({
      ...s,
      paperStatus: {
        ...s.paperStatus,
        ...Object.fromEntries(ids.map((id) => [id, next])),
      },
    }));
    toast(message, {
      actionLabel: "Undo",
      onAction: () =>
        update((s) => ({
          ...s,
          paperStatus: { ...s.paperStatus, ...before },
        })),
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
  const clear = () => {
    setQuery("");
    setStatus("all");
    setAiOnly(false);
  };

  let list = (
    <ul className="screening__list">
      {visible.map((p) => (
        <PaperRow
          key={p.id}
          onSelect={(on) =>
            setSelected((prev) =>
              on ? [...prev, p.id] : prev.filter((id) => id !== p.id)
            )
          }
          onStatus={(next, message) => setStatuses([p.id], next, message)}
          paper={p}
          selected={selected.includes(p.id)}
          status={state.paperStatus[p.id]}
        />
      ))}
    </ul>
  );
  if (loading) {
    list = <SkeletonRows label="Searching the literature" rows={4} />;
  } else if (!visible.length) {
    list = (
      <Card
        footer={
          <Button
            leadingIcon={<Glyph icon={FilterIcon} />}
            onClick={clear}
            variant="secondary"
          >
            Clear search and filters
          </Button>
        }
        title="No papers match"
        variant="no-border"
      >
        Try a broader search term, or show every status.
      </Card>
    );
  }

  return (
    <div className="screening">
      <header className="stage-head">
        <Text variant="h1">Evidence Screening</Text>
        <Text variant="lead">
          Search the literature retrieved for your key findings, then shortlist
          what belongs in the full text review.
        </Text>
        <div className="stage-head__badges">
          <Badge variant="info">{count("shortlisted")} shortlisted</Badge>
          <Badge variant="ai">
            {papers.filter((p) => p.aiSuggested).length} AI suggested
          </Badge>
          {state.done[2] ? <Badge variant="current-stage-complete" /> : null}
        </div>
      </header>
      {state.done[1] ? null : (
        <Card
          footer={
            <Link href={projectPath(project, "results")}>
              Finish Results &amp; Findings
            </Link>
          }
          title="Key findings are still in review"
          variant="border-left-warning"
        >
          Relevance scores use the current draft findings and may change once
          Results &amp; Findings is complete.
        </Card>
      )}
      <div className="screening__filters">
        <Input
          className="screening__search"
          label="Search papers"
          onValueChange={setQuery}
          placeholder="Search title, author, journal or abstract"
          value={query}
          variant="search"
        />
        <Select
          label="Filter by status"
          onValueChange={setStatus}
          options={statusOptions}
          value={status}
        />
        <Checkbox checked={aiOnly} onCheckedChange={setAiOnly}>
          AI suggested only
        </Checkbox>
      </div>
      <fieldset aria-label="Bulk actions" className="screening__bulk">
        <Checkbox
          checked={all}
          disabled={!visible.length || loading}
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
            variant="secondary"
          >
            Shortlist
          </Button>
          <Button
            disabled={!visibleSelected.length}
            leadingIcon={<Glyph icon={CheckListIcon} />}
            onClick={() => bulk("reviewed", "marked reviewed")}
            variant="secondary"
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
      <p aria-live="polite" className="screening__count">
        {loading
          ? "Searching…"
          : `${visible.length} of ${papers.length} papers`}
      </p>
      {list}
    </div>
  );
}
