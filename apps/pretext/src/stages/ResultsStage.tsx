import AiChat02Icon from "@hugeicons-pro/core-stroke-sharp/AiChat02Icon";
import Image01Icon from "@hugeicons-pro/core-stroke-sharp/Image01Icon";
import Settings02Icon from "@hugeicons-pro/core-stroke-sharp/Settings02Icon";
import { type ReactNode, type RefObject, useState } from "react";
import { Accordion } from "../kit/Accordion";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Dialog } from "../kit/Dialog";
import { Divider } from "../kit/Divider";
import { ListItem } from "../kit/ListItem";
import { Panel } from "../kit/Panel";
import { Progress } from "../kit/Progress";
import { Select } from "../kit/Select";
import { Tabs } from "../kit/Tabs";
import { Tag } from "../kit/Tag";
import { Text } from "../kit/Text";
import { Tooltip } from "../kit/Tooltip";
import { go, projectPath } from "../navigation";
import posthog from "../posthog";
import { ApprovedFindings } from "./ApprovedFindings";
import { CategoryTabs } from "./CategoryTabs";
import { evidenceFindings } from "./EvidenceFindings";
import { Glyph } from "./Glyph";
import { ResultDetail } from "./ResultDetail";
import { FindingTag } from "./ResultTags";
import { StageLocked } from "./StageParts";
import {
  type ResultCategory,
  resultCategoryLabels,
  resultById as rowById,
} from "./studyData";
import {
  isReviewed,
  resultStatus,
  type StudyState,
  setDone,
  type UpdateStudy,
} from "./useStudy";
import "./ResultsStage.css";

/** Each result status as the legend's tag, so its icon matches the key. */
const STATUS_TAG = {
  Excluded: "excluded",
  "Not reviewed": "not-reviewed",
  Reviewed: "reviewed",
} as const;

/** Findings grouped by review state, in the order they need attention. */
const FINDING_GROUPS = [
  ["pending", "Pending review"],
  ["approved", "Approved"],
  ["rejected", "Rejected"],
] as const;

export function ResultsStage({
  project,
  state,
  update,
  mainRef,
}: {
  project: string;
  state: StudyState;
  update: UpdateStudy;
  mainRef: RefObject<HTMLElement | null>;
}) {
  const [focus, setFocus] = useState<string | null>(null);
  const [view, setView] = useState("results");
  const [findingId, setFindingId] = useState("");
  const [chooserOpen, setChooserOpen] = useState(
    () => !window.matchMedia("(max-width: 760px)").matches
  );
  // Phones: the Workspace drawer stays closed until opened (Study.css).
  const [workspaceOpen, setWorkspaceOpen] = useState(
    () => !window.matchMedia("(max-width: 760px)").matches
  );
  const [findingExpanded, setFindingExpanded] = useState(true);
  const [manage, setManage] = useState(false);
  const [category, setCategory] = useState("all");
  const rows = state.resultOrder.flatMap((id) => rowById.get(id) ?? []);
  const categoryOf = (id: string) =>
    state.resultCategories[id] ?? rowById.get(id)?.category;
  const inCategory = (id: string) =>
    category === "all" || categoryOf(id) === category;
  const shownRows = rows.filter((r) => inCategory(r.id));
  const categories = (
    Object.entries(resultCategoryLabels) as [ResultCategory, string][]
  ).filter(([id]) =>
    rows.some((r) => r.category === id || state.resultCategories[r.id] === id)
  );
  const eligible = (id: string) => !state.excluded.includes(id);
  const reviewed = rows.filter((r) => isReviewed(state, r.id)).length;
  const excluded = state.excluded.length;
  const approved = evidenceFindings(state);
  const available = state.findings.filter(
    (f) => !state.excluded.includes(f.resultId)
  );
  const source = state.files.find(
    (f) => f.category === "results" && f.status === "parsed"
  );
  function generate(ids: string[]) {
    const records = rows
      .filter((r) => ids.includes(r.id) && eligible(r.id))
      .map((r) => ({
        id: crypto.randomUUID(),
        origin: "ai" as const,
        resultId: r.id,
        status: "pending" as const,
        text: r.finding,
      }));
    update((s) => ({ ...s, findings: [...s.findings, ...records] }));
    if (records.length) {
      posthog.capture("findings_generated", {
        finding_count: records.length,
      });
    }
    return records;
  }
  function move(id: string, target: string) {
    if (id === target || !rowById.has(id) || !rowById.has(target)) {
      return;
    }
    update((s) => {
      const next = s.resultOrder.filter((x) => x !== id);
      next.splice(s.resultOrder.indexOf(target), 0, id);
      return { ...s, resultOrder: next };
    });
  }
  function categorize(id: string, next: ResultCategory) {
    if (rowById.has(id)) {
      update((s) => ({
        ...s,
        resultCategories: { ...s.resultCategories, [id]: next },
      }));
    }
  }
  function revealDetail() {
    if (window.matchMedia("(max-width: 760px)").matches) {
      setChooserOpen(false);
      mainRef.current?.focus();
    }

    window.scrollTo({ top: 0 });
  }
  if (!source) {
    return (
      <StageLocked needs={0} project={project}>
        Upload the study results to review tables and figures.
      </StageLocked>
    );
  }
  const filteredFindings = available.filter((f) => inCategory(f.resultId));
  const queueFinding =
    filteredFindings.find((f) => f.id === findingId) ?? filteredFindings[0];
  const reviewingFinding = view === "findings";
  const row = reviewingFinding
    ? rowById.get(queueFinding?.resultId ?? "")
    : (shownRows.find((r) => r.id === focus) ?? shownRows[0]);
  function synthesise(ids: string[]) {
    const [first] = generate(ids);
    if (first) {
      setFindingId(first.id);
      setFindingExpanded(true);
    }
    setView("findings");
    setChooserOpen(true);
  }
  function selectFinding(id: string) {
    setFindingId(id);
    window.scrollTo({ top: 0 });
  }
  function renderDetail(): ReactNode {
    if (row) {
      return (
        <ResultDetail
          finding={
            reviewingFinding
              ? approved.find((f) => f.id === queueFinding?.id)
              : undefined
          }
          generate={() => generate([row.id])}
          key={row.id}
          row={row}
          selectedFindingId={reviewingFinding ? queueFinding?.id : undefined}
          source={source?.name ?? ""}
          state={state}
          update={update}
        />
      );
    }
    return (
      <Card title="No matches">
        <Text>Choose another filter to see more.</Text>
      </Card>
    );
  }

  const resultsTitle = `Results (${shownRows.length})`;
  // Findings come from the included results in the category shown that
  // don't have one yet; deciding on a finding is what reviews a result.
  const pendingIds = shownRows
    .filter(
      (r) => eligible(r.id) && !state.findings.some((f) => f.resultId === r.id)
    )
    .map((r) => r.id);
  const resultsList = (
    <div className="results-browser">
      <div className="result-actions">
        <Tag variant="reviewed">Reviewed</Tag>
        <Tag variant="excluded">Excluded</Tag>
        <Tag variant="not-reviewed">Not reviewed</Tag>
      </div>
      {/* The one way to make findings in bulk: from the included results in
          the category shown, so a category tab is how to choose a few. */}
      <Button
        disabled={!pendingIds.length}
        leadingIcon={<Glyph icon={AiChat02Icon} />}
        onClick={() => synthesise(pendingIds)}
        variant="ghost"
      >
        {`Generate findings (${pendingIds.length} result${pendingIds.length === 1 ? "" : "s"})`}
      </Button>
      <Text className="results-browser__hint" variant="small">
        {pendingIds.length
          ? "Approve or reject each finding to mark its result reviewed."
          : "Every included result in this category has findings."}
      </Text>
      <ul className="results-browser__list">
        {shownRows.map((result) => {
          const label = state.resultLabels[result.id] || result.label;
          const status = resultStatus(state, result.id);
          return (
            <li
              aria-current={row?.id === result.id || undefined}
              key={result.id}
            >
              <ListItem
                divider={false}
                icon={
                  result.kind === "figure" ? (
                    <Tooltip content="Figure">
                      <span
                        aria-label="Figure"
                        className="results-browser__kind"
                        role="img"
                      >
                        <Glyph className="list-item__icon" icon={Image01Icon} />
                      </span>
                    </Tooltip>
                  ) : undefined
                }
                label={label}
                onSelect={() => {
                  setFocus(result.id);
                  revealDetail();
                }}
              >
                {result.title}
              </ListItem>
              <Tooltip content={status}>
                <Tag
                  className="results-browser__status"
                  variant={STATUS_TAG[status]}
                >
                  {status}
                </Tag>
              </Tooltip>
            </li>
          );
        })}
      </ul>
    </div>
  );
  const findingsList = (
    <div className="results-stack">
      {FINDING_GROUPS.map(([status, label]) => {
        const group = filteredFindings.filter((f) => f.status === status);
        return group.length === 0 ? null : (
          <section className="finding-group-list" key={status}>
            <Text as="h3" className="finding-group-list__title" variant="small">
              {label} · {group.length}
            </Text>
            <ul className="finding-index">
              {group.map((f) => (
                <li key={f.id}>
                  <Accordion
                    items={[
                      {
                        details: (
                          <div className="results-stack">
                            <Text variant="small">
                              {state.resultLabels[f.resultId] ||
                                rowById.get(f.resultId)?.label}
                            </Text>
                            <FindingTag status={f.status} />
                          </div>
                        ),
                        title: f.text,
                        value: f.id,
                      },
                    ]}
                    onValueChange={([id]) => {
                      setFindingExpanded(Boolean(id));
                      if (id) {
                        selectFinding(id);
                      }
                    }}
                    value={
                      findingExpanded && queueFinding?.id === f.id ? [f.id] : []
                    }
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
  const panelContent = reviewingFinding ? findingsList : resultsList;
  return (
    <>
      <div className="results-categories">
        {categories.length > 1 ? (
          <Text className="study__categories-label" variant="label">
            Categories
          </Text>
        ) : null}
        {categories.length > 1 ? (
          <CategoryTabs
            aria-label="Result categories"
            onValueChange={(value) => {
              setCategory(value);
              setFocus(null);
              setFindingId("");
            }}
            tabs={[
              { label: "All", value: "all" },
              ...categories.map(([value, label]) => ({ label, value })),
            ]}
            value={category}
          />
        ) : null}
        {/* Beside the labels it manages: what each result is filed under. */}
        <Button
          leadingIcon={<Glyph icon={Settings02Icon} />}
          onClick={() => setManage(true)}
          variant="ghost"
        >
          Manage categories
        </Button>
      </div>
      <div className="study__body results-workspace">
        <aside
          aria-label="Results and findings browser"
          className="study__side"
        >
          <Panel
            className="study-panel results-browser-panel"
            onOpenChange={setChooserOpen}
            open={chooserOpen}
            title={
              reviewingFinding ? `Findings (${available.length})` : resultsTitle
            }
          >
            <Tabs
              aria-label="Results and findings"
              className="results-stage-tabs results-browser__views"
              onValueChange={(value) => {
                setView(value);
                setChooserOpen(true);
                window.scrollTo({ top: 0 });
              }}
              tabs={[
                { label: resultsTitle, value: "results" },
                { label: `Findings (${available.length})`, value: "findings" },
              ]}
              value={view}
            />
            {panelContent}
          </Panel>
        </aside>
        <main
          aria-label="Selected result or finding"
          className="study__main results-page"
          ref={mainRef}
          tabIndex={-1}
        >
          {renderDetail()}
        </main>
        <aside aria-label="Results workspace" className="study__side">
          <Panel
            className="study-panel"
            footer={
              <Button
                disabled={!approved.length}
                onClick={() => {
                  update((s) => setDone(s, 1, true));
                  go(projectPath(project, "evidence"));
                }}
              >
                Continue to Evidence Screening
              </Button>
            }
            onOpenChange={setWorkspaceOpen}
            open={workspaceOpen}
            title="Workspace"
            variant="workspace"
          >
            <div className="results-workspace__summary">
              <Text>Approved findings carry forward to literature.</Text>
              <Progress
                count
                label="Results review progress"
                max={rows.length}
                value={reviewed + excluded}
              />
              <Text as="h3" variant="section-heading">
                Results
              </Text>
              <Divider />
              <div className="result-actions">
                <Tag variant="reviewed">{reviewed} Reviewed</Tag>
                <Tag variant="excluded">{excluded} Excluded</Tag>
                <Tag variant="not-reviewed">
                  {rows.length - reviewed - excluded} not reviewed
                </Tag>
              </div>
              <Text as="h3" variant="section-heading">
                Findings
              </Text>
              <div className="result-actions">
                <Tag variant="shortlisted">{approved.length} approved</Tag>
                <Tag variant="excluded">
                  {available.filter((f) => f.status === "rejected").length}{" "}
                  rejected
                </Tag>
                <Tag variant="needs-attention">
                  {available.filter((f) => f.status === "pending").length}{" "}
                  pending review
                </Tag>
              </div>
              <Divider />
              <Text as="h3" variant="section-heading">
                Approved Findings
              </Text>
              <ApprovedFindings state={state} />
            </div>
          </Panel>
        </aside>
        <Dialog
          className="result-management-dialog"
          footer={<Button onClick={() => setManage(false)}>Done</Button>}
          onOpenChange={setManage}
          open={manage}
          showActions={false}
          showCloseButton
          title="Manage categories"
        >
          <ul aria-label="Result categories" className="result-management">
            {rows.map((r, i) => (
              <li key={r.id}>
                <span className="result-management__label">
                  {state.resultLabels[r.id] || r.label}
                </span>
                <Select
                  label={`Category for ${state.resultLabels[r.id] || r.label}`}
                  onValueChange={(value) =>
                    categorize(r.id, value as ResultCategory)
                  }
                  options={categories.map(([value, label]) => ({
                    label,
                    value,
                  }))}
                  value={state.resultCategories[r.id] ?? r.category}
                />
                <Button
                  aria-label={`Move ${state.resultLabels[r.id] || r.label} up`}
                  disabled={i === 0}
                  onClick={() => move(r.id, rows[i - 1].id)}
                  type="button"
                  variant="ghost"
                >
                  ↑
                </Button>
                <Button
                  aria-label={`Move ${state.resultLabels[r.id] || r.label} down`}
                  disabled={i === rows.length - 1}
                  onClick={() => move(r.id, rows[i + 1].id)}
                  type="button"
                  variant="ghost"
                >
                  ↓
                </Button>
              </li>
            ))}
          </ul>
        </Dialog>
      </div>
    </>
  );
}
