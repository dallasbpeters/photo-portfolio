import CheckListIcon from "@hugeicons-pro/core-stroke-sharp/CheckListIcon";
import FileRemoveIcon from "@hugeicons-pro/core-stroke-sharp/FileRemoveIcon";
import Tick02Icon from "@hugeicons-pro/core-stroke-sharp/Tick02Icon";
import Undo02Icon from "@hugeicons-pro/core-stroke-sharp/Undo02Icon";
import { useState } from "react";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import {
  Table,
  TableAction,
  type TableColumn,
  TableStack,
  TableStatus,
} from "../kit/Table";
import { Tabs } from "../kit/Tabs";
import { Tag, TagToggle } from "../kit/Tag";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import { Glyph } from "./Glyph";
import { SkeletonRows, StageLocked, useSimulatedLoad } from "./StageParts";
import { type ResultRow, resultRows } from "./studyData";
import {
  openIssues,
  type StudyState,
  toggleIn,
  type UpdateStudy,
} from "./useStudy";
import "./ResultsStage.css";

const LOAD_MS = 650;
type Filter = "all" | "figures" | "tables" | "excluded";

function filterRows(state: StudyState, filter: Filter) {
  const excluded = (r: ResultRow) => state.excluded.includes(r.id);
  switch (filter) {
    case "figures":
      return resultRows.filter((r) => r.kind === "figure" && !excluded(r));
    case "tables":
      return resultRows.filter((r) => r.kind === "table" && !excluded(r));
    case "excluded":
      return resultRows.filter(excluded);
    default:
      return resultRows.filter((r) => !excluded(r));
  }
}

function IssueCards({
  state,
  update,
}: {
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const issues = openIssues(state);
  if (!issues.length) {
    return (
      <Card title="No open parsing issues" variant="border-left-primary">
        Every flagged table and figure has been checked against its source.
      </Card>
    );
  }
  return (
    <section aria-label="Parsing issues" className="results__issues">
      {issues.map((row) => (
        <Card
          footer={
            <div className="stage-actions">
              <Button
                leadingIcon={<Glyph icon={Tick02Icon} />}
                onClick={() => {
                  update((s) => ({
                    ...s,
                    resolved: toggleIn(s.resolved, row.id, true),
                    reviewed: toggleIn(s.reviewed, row.id, true),
                  }));
                  toast(`${row.label} confirmed against the source.`, {
                    actionLabel: "Undo",
                    onAction: () =>
                      update((s) => ({
                        ...s,
                        resolved: toggleIn(s.resolved, row.id, false),
                      })),
                  });
                }}
                variant="secondary"
              >
                Confirm and resolve
              </Button>
              <Button
                leadingIcon={<Glyph icon={FileRemoveIcon} />}
                onClick={() => {
                  update((s) => ({
                    ...s,
                    excluded: toggleIn(s.excluded, row.id, true),
                  }));
                  toast(`${row.label} excluded from the findings.`, {
                    actionLabel: "Undo",
                    onAction: () =>
                      update((s) => ({
                        ...s,
                        excluded: toggleIn(s.excluded, row.id, false),
                      })),
                  });
                }}
                variant="no-border-danger"
              >
                Exclude result
              </Button>
            </div>
          }
          key={row.id}
          title={`${row.label} · Needs attention`}
          variant="border-left-warning"
        >
          {row.issue ?? ""}
        </Card>
      ))}
    </section>
  );
}

function ResultsTable({
  rows,
  state,
  update,
}: {
  rows: ResultRow[];
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const columns: TableColumn<ResultRow>[] = [
    {
      cell: (r) => <TableStack sub={r.title} title={r.label} />,
      header: "Result",
      key: "result",
    },
    {
      cell: (r) => <span className="results__finding">{r.finding}</span>,
      header: "Parsed finding",
      key: "finding",
    },
    {
      cell: (r) => {
        if (state.excluded.includes(r.id)) {
          return <Tag variant="excluded" />;
        }
        if (r.issue && !state.resolved.includes(r.id)) {
          return <Tag variant="needs-attention" />;
        }
        return state.reviewed.includes(r.id) ? (
          <TableStatus>Reviewed</TableStatus>
        ) : (
          <TableStatus tone="neutral">Not reviewed</TableStatus>
        );
      },
      header: "Status",
      key: "status",
    },
    {
      cell: (r) => {
        const excluded = state.excluded.includes(r.id);
        const blocked = Boolean(r.issue && !state.resolved.includes(r.id));
        return (
          <div className="results__row-actions">
            <TagToggle
              aria-label={`Mark ${r.label} reviewed`}
              disabled={excluded || blocked}
              onPressedChange={(on) =>
                update((s) => ({
                  ...s,
                  reviewed: toggleIn(s.reviewed, r.id, on),
                }))
              }
              pressed={state.reviewed.includes(r.id)}
            />
            <TableAction
              onClick={() => {
                update((s) => ({
                  ...s,
                  excluded: toggleIn(s.excluded, r.id, !excluded),
                }));
                toast(
                  excluded
                    ? `${r.label} restored.`
                    : `${r.label} excluded from the findings.`
                );
              }}
            >
              <Glyph icon={excluded ? Undo02Icon : FileRemoveIcon} />
              {excluded ? "Restore" : "Exclude"}
            </TableAction>
          </div>
        );
      },
      header: "Actions",
      key: "actions",
    },
  ];
  return (
    <div className="stage-scroll">
      <Table
        caption="Parsed study results"
        className="results__table"
        columns={columns}
        empty="No results in this view."
        getRowKey={(r) => r.id}
        rows={rows}
      />
    </div>
  );
}

export function ResultsStage({
  project,
  state,
  update,
}: {
  project: string;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const [filter, setFilter] = useState<Filter>("all");
  const loading = useSimulatedLoad(LOAD_MS);
  const hasResults = state.files.some(
    (f) => f.category === "results" && f.status === "parsed"
  );
  const active = resultRows.filter((r) => !state.excluded.includes(r.id));
  const reviewed = active.filter((r) => state.reviewed.includes(r.id)).length;
  const issues = openIssues(state).length;
  const reviewable = active.filter(
    (r) =>
      !(
        state.reviewed.includes(r.id) ||
        (r.issue && !state.resolved.includes(r.id))
      )
  );
  const head = (
    <header className="stage-head">
      <Text variant="h1">Results &amp; Findings</Text>
      <Text variant="lead">
        Check each parsed table and figure against its source, settle anything
        flagged, and mark it reviewed.
      </Text>
      <div className="stage-head__badges">
        <Badge variant="info">
          {reviewed} of {active.length} reviewed
        </Badge>
        {issues ? (
          <Badge variant="warning">
            {issues} {issues === 1 ? "issue" : "issues"} to resolve
          </Badge>
        ) : null}
        {state.done[1] ? <Badge variant="current-stage-complete" /> : null}
      </div>
    </header>
  );
  if (!hasResults) {
    return (
      <div className="results">
        {head}
        <StageLocked needs={0} project={project}>
          No study results have been parsed yet. Upload the results tables in
          Data Ingestion first.
        </StageLocked>
      </div>
    );
  }
  const count = (f: Filter) => filterRows(state, f).length;
  const tab = (value: Filter, label: string) => ({
    label: `${label} (${count(value)})`,
    panel: (
      <ResultsTable
        rows={filterRows(state, value)}
        state={state}
        update={update}
      />
    ),
    value,
  });
  return (
    <div className="results">
      {head}
      {loading ? (
        <SkeletonRows label="Loading parsed results" rows={5} />
      ) : (
        <>
          <IssueCards state={state} update={update} />
          <div className="results__toolbar">
            <Text as="h2" variant="h3">
              Parsed results
            </Text>
            <Button
              disabled={!reviewable.length}
              leadingIcon={<Glyph icon={CheckListIcon} />}
              onClick={() => {
                const ids = reviewable.map((r) => r.id);
                update((s) => ({
                  ...s,
                  reviewed: [...new Set([...s.reviewed, ...ids])],
                }));
                toast(`${ids.length} results marked reviewed.`, {
                  actionLabel: "Undo",
                  onAction: () =>
                    update((s) => ({
                      ...s,
                      reviewed: s.reviewed.filter((id) => !ids.includes(id)),
                    })),
                });
              }}
              variant="secondary"
            >
              Mark all reviewed
            </Button>
          </div>
          <Tabs
            aria-label="Filter results"
            onValueChange={(v) => setFilter(v as Filter)}
            tabs={[
              tab("all", "All results"),
              tab("figures", "Figures"),
              tab("tables", "Tables"),
              tab("excluded", "Excluded"),
            ]}
            value={filter}
          />
        </>
      )}
    </div>
  );
}
