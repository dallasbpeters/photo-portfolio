import CheckListIcon from "@hugeicons-pro/core-stroke-sharp/CheckListIcon";
import RefreshIcon from "@hugeicons-pro/core-stroke-sharp/RefreshIcon";
import Tick02Icon from "@hugeicons-pro/core-stroke-sharp/Tick02Icon";
import { useState } from "react";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { ButtonGroup, ButtonGroupItem } from "../kit/ButtonGroup";
import { Select } from "../kit/Select";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import { Glyph } from "./Glyph";
import {
  decideUpdate,
  type SourceStatus,
  type SourceUpdate,
  sourceUpdates,
} from "./sourceUpdates";
import type { StudyState, UpdateStudy } from "./useStudy";
import "./SourceUpdatesPanel.css";

export type RightTab = "sources" | "status";

/**
 * The right panel's two views, Status and Source updates, as the kit's
 * Button Group. Both are labeled; the pending count rides on Source updates.
 */
export function RightPanelTabs({
  onChange,
  state,
  tab,
}: {
  onChange: (tab: RightTab) => void;
  state: StudyState;
  tab: RightTab;
}) {
  const open = sourceUpdates(state).filter((u) => u.status === "pending");
  return (
    <ButtonGroup className="right-tabs" label="Right panel">
      <ButtonGroupItem
        aria-pressed={tab === "status"}
        icon={<Glyph icon={CheckListIcon} />}
        onClick={() => onChange("status")}
      >
        Status
      </ButtonGroupItem>
      <ButtonGroupItem
        aria-pressed={tab === "sources"}
        icon={<Glyph icon={RefreshIcon} />}
        onClick={() => onChange("sources")}
      >
        Source updates
        {open.length ? (
          <Badge
            className="right-tabs__count"
            icon={null}
            title={`${open.length} pending`}
            variant="warning"
          >
            {open.length}
          </Badge>
        ) : null}
      </ButtonGroupItem>
    </ButtonGroup>
  );
}

type Filter = "all" | "ignored" | "open";

const FILTERS = [
  { label: "Pending and queued", value: "open" },
  { label: "Ignored", value: "ignored" },
  { label: "All updates", value: "all" },
];

const EMPTY: Record<Filter, string> = {
  all: "No source updates.",
  ignored: "No ignored source updates.",
  open: "No pending or queued source updates.",
};

const SHOWN: Record<Filter, SourceStatus[]> = {
  all: ["pending", "queued", "ignored"],
  ignored: ["ignored"],
  open: ["pending", "queued"],
};

const STATUS_BADGE: Record<
  SourceStatus,
  { label: string; variant: "paused" | "success" | "warning" }
> = {
  ignored: { label: "Ignored", variant: "paused" },
  pending: { label: "Pending", variant: "warning" },
  queued: { label: "Queued for Rework", variant: "success" },
};

const CHANGE: Record<SourceUpdate["change"], string> = {
  added: "added",
  changed: "changed",
  removed: "removed",
};

function UpdateRow({
  item,
  update,
}: {
  item: SourceUpdate;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const badge = STATUS_BADGE[item.status];
  const decide = (decision: "ignore" | "incorporate" | null) => {
    update((s) => decideUpdate(s, item.id, decision));
    if (decision === "incorporate") {
      toast(
        `Queued for ${item.sectionTitle}. Rework the section to bring it in.`
      );
    } else if (decision === "ignore") {
      toast(`Ignored for ${item.sectionTitle}. Its text stays as it is.`);
    }
  };
  return (
    <li className="source-update" data-status={item.status}>
      <button
        aria-expanded={open}
        className="source-update__head"
        onClick={() => setOpen((v) => !v)}
        type="button"
      >
        <span className="source-update__kind">
          {item.kind} {CHANGE[item.change]}
        </span>
        <span className="source-update__label">{item.label}</span>
      </button>
      <div className="source-update__meta">
        <Badge variant={badge.variant}>{badge.label}</Badge>
      </div>
      {open ? (
        <div className="source-update__compare">
          <div>
            <Text as="h4" variant="small">
              Before
            </Text>
            <p>{item.before || "Not in the sources then."}</p>
          </div>
          <div>
            <Text as="h4" variant="small">
              After
            </Text>
            <p>{item.after || "Removed from the sources."}</p>
          </div>
        </div>
      ) : null}
      <div className="source-update__actions">
        {item.status === "pending" ? (
          <>
            <Button onClick={() => decide("incorporate")} variant="ghost">
              Incorporate
            </Button>
            <Button onClick={() => decide("ignore")} variant="no-border-text">
              Ignore
            </Button>
          </>
        ) : (
          <Button onClick={() => decide(null)} variant="no-border-text">
            Undo {item.status === "queued" ? "Incorporate" : "Ignore"}
          </Button>
        )}
      </div>
    </li>
  );
}

/**
 * Source updates, against each section they affect. Nothing in the text
 * changes here: Incorporate queues an update for the section's next Rework,
 * Ignore keeps the text and records the decision.
 */
export function SourceUpdatesPanel({
  state,
  update,
}: {
  state: StudyState;
  update: UpdateStudy;
}) {
  const [filter, setFilter] = useState<Filter>("open");
  const all = sourceUpdates(state);
  const shown = all.filter((u) => SHOWN[filter].includes(u.status));
  const sections = [...new Set(shown.map((u) => u.sectionTitle))];
  return (
    <div className="source-updates">
      {/* No filter over an empty list: it shows only once there is an
          update to filter. */}
      {all.length > 0 ? (
        <Select
          label="Show source updates"
          onValueChange={(v) => setFilter(v as Filter)}
          options={FILTERS}
          value={filter}
        />
      ) : null}
      {shown.length === 0 ? (
        <p className="source-updates__empty">
          <Glyph icon={Tick02Icon} />
          {all.length ? EMPTY[filter] : EMPTY.all}
        </p>
      ) : (
        sections.map((title) => (
          <section className="source-updates__section" key={title}>
            <Text as="h3" variant="section-heading">
              {title}
            </Text>
            <ul className="source-updates__list">
              {shown
                .filter((u) => u.sectionTitle === title)
                .map((u) => (
                  <UpdateRow item={u} key={u.id} update={update} />
                ))}
            </ul>
          </section>
        ))
      )}
      <Text className="source-updates__note" variant="small">
        Updates appear when a finding, Interpretation, background topic or the
        Study Context changes after a section was written. Rework a section to
        bring in what you incorporated.
      </Text>
    </div>
  );
}
