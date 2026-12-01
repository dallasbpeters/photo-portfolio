import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import CheckmarkCircle02Icon from "@hugeicons-pro/core-stroke-sharp/CheckmarkCircle02Icon";
import MoreHorizontalIcon from "@hugeicons-pro/core-stroke-sharp/MoreHorizontalIcon";
import PencilIcon from "@hugeicons-pro/core-stroke-sharp/PencilIcon";
import StarIcon from "@hugeicons-pro/core-stroke-sharp/StarIcon";
import Tick02Icon from "@hugeicons-pro/core-stroke-sharp/Tick02Icon";
import ViewIcon from "@hugeicons-pro/core-stroke-sharp/ViewIcon";
import { useId, useState } from "react";
import { Button } from "../kit/Button";
import {
  ButtonGroup,
  ButtonGroupItem,
  ExcludeIcon,
  LinkedFigureIcon,
  ResetIcon,
} from "../kit/ButtonGroup";
import { Card } from "../kit/Card";
import { Dialog } from "../kit/Dialog";
import { Input } from "../kit/Input";
import { Menu, type MenuItem } from "../kit/Menu";
import { Select } from "../kit/Select";
import { Text } from "../kit/Text";
import { Textarea } from "../kit/Textarea";
import { useToast } from "../kit/Toast";
import { type Finding, FindingBody } from "./EvidenceFindings";
import { Glyph } from "./Glyph";
import { previewInfo, ResultPreview } from "./ResultPreview";
import { FindingTag } from "./ResultTags";
import { type ResultRow, resultById } from "./studyData";
import {
  type FindingStatus,
  type StudyState,
  toggleIn,
  type UpdateStudy,
} from "./useStudy";

/**
 * The rarer actions on a finding (edit, send back to pending, remove), in a
 * menu at the top of its card beside its status.
 */
function FindingMenu({
  onEdit,
  onRemove,
  onStatus,
  status,
}: {
  onEdit: () => void;
  onRemove: () => void;
  onStatus: (status: FindingStatus) => void;
  status: FindingStatus;
}) {
  const more: MenuItem[] = [
    { id: "edit", label: "Edit finding", onSelect: onEdit },
    ...(status === "pending"
      ? []
      : [
          {
            id: "pending",
            label: "Send back to pending",
            onSelect: () => onStatus("pending"),
          },
        ]),
    { id: "remove", label: "Remove finding", onSelect: onRemove },
  ];
  return (
    <Menu
      aria-label="More actions for this finding"
      items={more}
      variant="icon"
    >
      <Glyph icon={MoreHorizontalIcon} />
    </Menu>
  );
}

/** The one decision on a pending finding: Approve or Reject, in plain view. */
function FindingDecision({
  excluded,
  onStatus,
}: {
  excluded: boolean;
  onStatus: (status: FindingStatus) => void;
}) {
  return (
    <>
      <Button
        disabled={excluded}
        leadingIcon={<Glyph icon={Tick02Icon} />}
        onClick={() => onStatus("approved")}
        variant="ghost-positive"
      >
        Approve
      </Button>
      <Button
        leadingIcon={<Glyph icon={Cancel01Icon} />}
        onClick={() => onStatus("rejected")}
        variant="ghost-danger"
      >
        Reject
      </Button>
    </>
  );
}

/**
 * Whether a finding is Key: Key findings go on to literature screening and
 * the Discussion; the rest stay in the Results. A plain toggle button; on,
 * its star turns blue. A rejected finding goes nowhere, so it has none.
 */
function KeyChoice({
  isKey,
  onChange,
}: {
  isKey: boolean;
  onChange: (key: boolean) => void;
}) {
  return (
    <Button
      aria-pressed={isKey}
      className="key-button"
      leadingIcon={<Glyph className="key-button__star" icon={StarIcon} />}
      onClick={() => onChange(!isKey)}
      title={
        isKey
          ? "Key: goes on to literature screening and the Discussion"
          : "Not key: stays in the Results only"
      }
      variant="ghost"
    >
      Key
    </Button>
  );
}

/**
 * Shows where the result stands: marked, it reads "Reviewed" with a check
 * and a second press takes the mark off again. Each press is confirmed.
 */
function ReviewToggle({
  excluded,
  label,
  onChange,
  reviewed,
}: {
  excluded: boolean;
  label: string;
  onChange: (reviewed: boolean) => void;
  reviewed: boolean;
}) {
  const { toast } = useToast();
  if (excluded) {
    return null;
  }
  return (
    <Button
      aria-pressed={reviewed}
      leadingIcon={
        reviewed ? <Glyph icon={CheckmarkCircle02Icon} /> : undefined
      }
      onClick={() => {
        onChange(!reviewed);
        toast(
          reviewed
            ? `${label} is no longer marked reviewed.`
            : `${label} marked reviewed.`
        );
      }}
      variant={reviewed ? "ghost" : "positive"}
    >
      {reviewed ? "Reviewed" : "Mark Reviewed"}
    </Button>
  );
}

/** "8 rows · from Results.docx": what the result holds and where it came from. */
function resultSummary(row: ResultRow, source: string) {
  const table = previewInfo(row);
  let holds = "Text";
  if (table) {
    holds = `${table.rows.length} row${table.rows.length === 1 ? "" : "s"}`;
  } else if (row.kind === "figure") {
    holds = "Figure";
  }
  return source ? `${holds} · from ${source}` : holds;
}

/** An excluded result can't hold findings: one line and the way back. */
function ExcludedFindings({
  label,
  onInclude,
}: {
  label: string;
  onInclude: () => void;
}) {
  return (
    <Card title={`Findings for ${label}`}>
      <Text>This result is excluded. Include it to add findings.</Text>
      <div className="result-actions">
        <Button onClick={onInclude} variant="ghost">
          Include result
        </Button>
      </div>
    </Card>
  );
}

/** Exclude and Include share one button; Clear review undoes either mark. */
function ExclusionActions({
  excluded,
  onClear,
  onExclude,
  reviewed,
}: {
  excluded: boolean;
  onClear: () => void;
  onExclude: (excluded: boolean) => void;
  reviewed: boolean;
}) {
  return (
    <>
      <ButtonGroupItem
        aria-pressed={excluded}
        icon={<ExcludeIcon />}
        onClick={() => onExclude(!excluded)}
        tone="danger"
      >
        {excluded ? "Include result" : "Exclude result"}
      </ButtonGroupItem>
      <ButtonGroupItem
        disabled={!(reviewed || excluded)}
        icon={<ResetIcon />}
        onClick={onClear}
      >
        Clear review
      </ButtonGroupItem>
    </>
  );
}

export function ResultDetail({
  row,
  selectedFindingId,
  finding,
  state,
  update,
  source,
  generate,
}: {
  row: ResultRow;
  selectedFindingId?: string;
  finding?: Finding;
  state: StudyState;
  update: UpdateStudy;
  source: string;
  generate: () => void;
}) {
  const headingId = useId();
  const [dialog, setDialog] = useState<
    "label" | "source" | "figure" | "finding" | null
  >(null);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState("");
  const label = state.resultLabels[row.id] || row.label;
  const reviewed = state.reviewed.includes(row.id);
  const excluded = state.excluded.includes(row.id);
  const eligible = reviewed && !excluded;
  const findings = state.findings.filter((f) => f.resultId === row.id);
  const linked = resultById.get(state.figureLinks[row.id]);
  const { toast } = useToast();
  /** Clears the review and the exclusion, with a way to put them back. */
  function clearReview() {
    const before = { excluded, reviewed };
    review("reset");
    toast(`${label}'s review cleared.`, {
      actionLabel: "Undo",
      onAction: () =>
        update((s) => ({
          ...s,
          excluded: toggleIn(s.excluded, row.id, before.excluded),
          resolved: toggleIn(s.resolved, row.id, before.reviewed),
          reviewed: toggleIn(s.reviewed, row.id, before.reviewed),
        })),
    });
  }
  function review(status: "reviewed" | "excluded" | "reset") {
    update((s) => ({
      ...s,
      excluded: toggleIn(s.excluded, row.id, status === "excluded"),
      resolved: toggleIn(s.resolved, row.id, status === "reviewed"),
      reviewed: toggleIn(s.reviewed, row.id, status === "reviewed"),
    }));
  }
  function findingStatus(id: string, status: FindingStatus) {
    update((s) => ({
      ...s,
      findings: s.findings.map((f) => (f.id === id ? { ...f, status } : f)),
    }));
  }
  function writeFinding(id = "", text = "") {
    setEditing(id);
    setDraft(text);
    setDialog("finding");
  }
  function save() {
    if (dialog === "label") {
      update((s) => ({
        ...s,
        resultLabels: { ...s.resultLabels, [row.id]: draft.trim() },
      }));
    }
    if (dialog === "figure") {
      update((s) => ({
        ...s,
        figureLinks: { ...s.figureLinks, [row.id]: draft },
        linkedFigures: toggleIn(s.linkedFigures, row.id, Boolean(draft)),
      }));
    }
    if (dialog === "finding") {
      const record = {
        id: editing || crypto.randomUUID(),
        resultId: row.id,
        status: "pending" as const,
        text: draft.trim(),
      };
      update((s) => ({
        ...s,
        findings: editing
          ? s.findings.map((f) => (f.id === editing ? record : f))
          : [...s.findings, record],
      }));
    }
    setDialog(null);
  }
  const titles = {
    figure: "Linked figure",
    finding: editing ? "Edit finding" : "Add finding",
    label: "Edit result label",
    source: "Source",
  };
  const displayFindings = selectedFindingId
    ? findings.filter((f) => f.id === selectedFindingId)
    : findings;
  const findingSection = excluded ? (
    <ExcludedFindings label={label} onInclude={() => review("reset")} />
  ) : (
    <section className="results-stack">
      <div className="result-actions result-actions--split">
        <Text as="h2" variant="h4">
          {selectedFindingId ? "Finding" : "Findings"} for {label}
        </Text>
        <Button disabled={!eligible} onClick={generate} variant="ghost">
          Generate Finding
        </Button>
        <Button
          disabled={excluded}
          onClick={() => writeFinding()}
          variant="ghost"
        >
          Add Finding
        </Button>
      </div>
      {displayFindings.map((f) => (
        <Card key={f.id}>
          <div className="finding-card">
            <div className="finding-card__head">
              <FindingTag status={f.status} />
              <FindingMenu
                onEdit={() => writeFinding(f.id, f.text)}
                onRemove={() =>
                  update((s) => ({
                    ...s,
                    findings: s.findings.filter((x) => x.id !== f.id),
                    links: s.links.filter((l) => l.findingId !== f.id),
                  }))
                }
                onStatus={(status) => findingStatus(f.id, status)}
                status={f.status}
              />
            </div>
            {finding && f.id === selectedFindingId ? (
              // The selected finding in full, in its own card: badges, text
              // and rationale belong to it, not to the result below.
              <FindingBody finding={finding} showDecision={false} />
            ) : (
              <Text>{f.text}</Text>
            )}
            {f.status === "rejected" ? null : (
              <div className="result-actions result-actions--end">
                <KeyChoice
                  isKey={f.key !== false}
                  onChange={(key) =>
                    update((s) => ({
                      ...s,
                      findings: s.findings.map((x) =>
                        x.id === f.id ? { ...x, key } : x
                      ),
                    }))
                  }
                />
                {f.status === "pending" ? (
                  <FindingDecision
                    excluded={excluded}
                    onStatus={(status) => findingStatus(f.id, status)}
                  />
                ) : null}
              </div>
            )}
          </div>
        </Card>
      ))}
      {!findings.length && <Text>No findings for this result yet.</Text>}
    </section>
  );
  return (
    <>
      {Boolean(selectedFindingId) && findingSection}
      <article aria-labelledby={headingId} className="result-article">
        <header className="result-article__header">
          <Text as="h1" id={headingId} variant="h4">
            {label}: {row.title}
          </Text>
          <div className="result-article__tools">
            <Button
              aria-label="Edit result label"
              leadingIcon={<Glyph icon={PencilIcon} />}
              onClick={() => {
                setDraft(label);
                setDialog("label");
              }}
              title="Edit result label"
              variant="no-border-text"
            />
            <Button
              className="result-article__source"
              leadingIcon={<Glyph icon={ViewIcon} />}
              onClick={() => setDialog("source")}
              variant="ghost"
            >
              Source
            </Button>
          </div>
        </header>
        <Text variant="small">{resultSummary(row, source)}</Text>
        {/* The result's own data, inside its container, above its actions. */}
        <ResultPreview row={row} />
        {row.issue && !state.resolved.includes(row.id) && !excluded && (
          <Card title="Parsing issue">{row.issue}</Card>
        )}
        <div className="result-actions result-actions--end">
          <ReviewToggle
            excluded={excluded}
            label={label}
            onChange={(on) => review(on ? "reviewed" : "reset")}
            reviewed={eligible}
          />
          <ButtonGroup label="Result actions">
            <ExclusionActions
              excluded={excluded}
              onClear={clearReview}
              onExclude={(on) => review(on ? "excluded" : "reset")}
              reviewed={reviewed}
            />
            {row.kind === "table" && (
              <ButtonGroupItem
                icon={<LinkedFigureIcon />}
                onClick={() => {
                  setDraft(linked?.id ?? "");
                  setDialog("figure");
                }}
              >
                {linked ? linked.label : "Add Linked Figure"}
              </ButtonGroupItem>
            )}
          </ButtonGroup>
        </div>
      </article>
      {!selectedFindingId && findingSection}
      <Dialog
        footer={
          dialog === "source" ? (
            <Button onClick={() => setDialog(null)}>Close</Button>
          ) : (
            <Button
              disabled={dialog !== "figure" && !draft.trim()}
              onClick={save}
            >
              Save
            </Button>
          )
        }
        onOpenChange={(open) => {
          if (!open) {
            setDialog(null);
          }
        }}
        open={dialog !== null}
        showActions={false}
        showCloseButton
        title={titles[dialog ?? "source"]}
      >
        {dialog === "label" && (
          <Input
            label="Result label"
            onValueChange={setDraft}
            showLabel
            value={draft}
            variant="text-field"
          />
        )}
        {dialog === "finding" && (
          <Textarea
            label="Finding text"
            onValueChange={setDraft}
            showLabel
            value={draft}
          />
        )}
        {dialog === "figure" && (
          <Select
            label="Figure"
            onValueChange={setDraft}
            options={[
              { label: "No linked figure", value: "" },
              ...state.resultOrder
                .flatMap((id) => resultById.get(id) ?? [])
                .filter((r) => r.kind === "figure")
                .map((r) => ({
                  label: `${r.label} · ${r.title}`,
                  value: r.id,
                })),
            ]}
            showLabel
            value={draft}
          />
        )}
        {dialog === "source" && (
          <>
            <strong>{source}</strong>
            <p>
              {row.label}: {row.title}
            </p>
            <ResultPreview row={row} />
          </>
        )}
      </Dialog>
    </>
  );
}
