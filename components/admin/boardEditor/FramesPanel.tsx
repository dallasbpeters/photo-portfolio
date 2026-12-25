import { HugeiconsIcon } from "@hugeicons/react";
import ArrowExpand01Icon from "@hugeicons-pro/core-stroke-standard/ArrowExpand01Icon";
import Cancel01Icon from "@hugeicons-pro/core-stroke-standard/Cancel01Icon";
import FrameIcon from "@hugeicons-pro/core-stroke-standard/FrameIcon";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "@/lib/nextRouterCompat";
import { requestFocus } from "../../../boards/canvas/focusRequest";
import { outputImageOf } from "../../../boards/itemOutput";
import {
  FRAME_STATUS_LABELS,
  FRAME_STATUSES,
  type FrameEntry,
  type FrameStatus,
  framesOf,
  matchesQuery,
  parseTagInput,
} from "../../../config/frameInventory";
import type { BoardItem } from "../../../types";
import { OptionSelect } from "../../ui/option-select";
import "../../../boards/boardChrome.css";
import "./FramesPanel.css";

/**
 * Every frame on the board, as a list to find, name and track them by.
 *
 * A board with thirty frames is a board you scroll around looking for the one
 * you want. Here each frame is a row: press it to be taken there, open it to
 * edit it on its own, and rename it, set its status or tag it in place.
 */
interface FramesPanelProps {
  items: BoardItem[];
  /** Applies an edit to the board, through its history and its save. */
  onChange: (items: BoardItem[]) => void;
  onClose: () => void;
  /** Opens a frame full screen in the frame editor. */
  onOpen: (frameId: string) => void;
}

type StatusFilter = FrameStatus | "all";

export function FramesPanel({
  items,
  onChange,
  onClose,
  onOpen,
}: FramesPanelProps) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const frames = useMemo(
    () => framesOf(items, (item) => outputImageOf(item, items)),
    [items]
  );
  const shown = frames.filter(
    (entry) =>
      (status === "all" || entry.status === status) &&
      matchesQuery(entry, query)
  );

  /** One frame's config or name changed, on the board as it is now. */
  const edit = (id: string, patch: (frame: BoardItem) => BoardItem) =>
    onChange(items.map((item) => (item.id === id ? patch(item) : item)));
  const setConfig = (id: string, key: string, value: unknown) =>
    edit(id, (frame) => ({
      ...frame,
      config: { ...frame.config, [key]: value },
    }));

  const goTo = (id: string) => {
    const frame = items.find((item) => item.id === id);
    if (frame) {
      requestFocus(frame);
    }
  };

  return (
    <div className="board-panel board-panel--column panel-surface panel-docked frames-panel">
      <header className="panel-header">
        <span className="panel-header__title">
          <HugeiconsIcon aria-hidden icon={FrameIcon} size={13} />
          Frames
          <span className="frames-panel__count">{frames.length}</span>
        </span>
        <button
          aria-label="Close frames"
          className="panel-icon-button panel-icon-button--plain"
          onClick={onClose}
          type="button"
        >
          <HugeiconsIcon aria-hidden icon={Cancel01Icon} size={13} />
        </button>
      </header>

      {frames.length > 0 ? (
        <div className="frames-panel__filters">
          <input
            aria-label="Search frames"
            className="panel-field"
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or tag"
            type="search"
            value={query}
          />
          <OptionSelect
            aria-label="Filter by status"
            onValueChange={(next) => setStatus(next as StatusFilter)}
            options={[
              { label: "All", value: "all" },
              ...FRAME_STATUSES.map((s) => ({
                label: FRAME_STATUS_LABELS[s],
                value: s,
              })),
            ]}
            size="sm"
            value={status}
          />
        </div>
      ) : null}

      <ul className="panel-list frames-panel__list">
        {frames.length === 0 ? (
          <li className="panel-empty">
            No frames on this board yet. Select a few items and group them into
            a frame, or add one from the toolbar.
          </li>
        ) : null}
        {frames.length > 0 && shown.length === 0 ? (
          <li className="panel-empty">
            No frames match.{" "}
            <button
              className="frames-panel__clear"
              onClick={() => {
                setQuery("");
                setStatus("all");
              }}
              type="button"
            >
              Clear filters
            </button>
          </li>
        ) : null}
        {shown.map((entry) => (
          <FrameRow
            entry={entry}
            key={entry.id}
            onGoTo={() => goTo(entry.id)}
            onOpen={() => onOpen(entry.id)}
            onRename={(name) =>
              edit(entry.id, (frame) => ({ ...frame, body: name }))
            }
            onStatus={(next) => setConfig(entry.id, "status", next)}
            onTags={(tags) => setConfig(entry.id, "tags", tags)}
          />
        ))}
      </ul>
    </div>
  );
}

function FrameRow({
  entry,
  onGoTo,
  onOpen,
  onRename,
  onStatus,
  onTags,
}: {
  entry: FrameEntry;
  onGoTo: () => void;
  onOpen: () => void;
  onRename: (name: string) => void;
  onStatus: (status: FrameStatus) => void;
  onTags: (tags: string[]) => void;
}) {
  const named = entry.name === "Untitled frame" ? "" : entry.name;
  return (
    <li className="frames-panel__row">
      <button
        aria-label={`Go to ${entry.name}`}
        className="frames-panel__thumb"
        onClick={onGoTo}
        type="button"
      >
        {entry.thumb ? (
          <img
            alt=""
            className="frames-panel__image"
            height={56}
            src={entry.thumb}
            width={56}
          />
        ) : (
          <HugeiconsIcon aria-hidden icon={FrameIcon} size={16} />
        )}
      </button>
      <div className="frames-panel__body">
        {/* Keyed on the stored name so an undo puts the field back too. */}
        <input
          aria-label="Frame name"
          className="frames-panel__name"
          defaultValue={named}
          key={named}
          onBlur={(e) => {
            const next = e.target.value.trim();
            if (next !== named) {
              onRename(next);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.currentTarget.blur();
            }
          }}
          placeholder="Untitled frame"
        />
        <p className="frames-panel__meta">
          {entry.print ?? `${entry.width} × ${entry.height}`} · {entry.count}{" "}
          {entry.count === 1 ? "item" : "items"}
        </p>
        <div className="frames-panel__controls">
          <span
            className={`frames-panel__chip frames-panel__chip--${entry.status}`}
          >
            <OptionSelect
              aria-label="Status"
              onValueChange={(next) => onStatus(next as FrameStatus)}
              options={FRAME_STATUSES.map((s) => ({
                label: FRAME_STATUS_LABELS[s],
                value: s,
              }))}
              size="sm"
              tone="inherit"
              value={entry.status}
              width="fit"
            />
          </span>
          <input
            aria-label="Tags"
            className="frames-panel__tags"
            defaultValue={entry.tags.join(", ")}
            key={entry.tags.join(",")}
            onBlur={(e) => {
              const next = parseTagInput(e.target.value);
              if (next.join(",") !== entry.tags.join(",")) {
                onTags(next);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.currentTarget.blur();
              }
            }}
            placeholder="Add tags"
          />
        </div>
      </div>
      <button
        aria-label={`Open ${entry.name}`}
        className="panel-icon-button"
        onClick={onOpen}
        title="Open to edit"
        type="button"
      >
        <HugeiconsIcon aria-hidden icon={ArrowExpand01Icon} size={14} />
      </button>
    </li>
  );
}

/**
 * Opens the frame a link names (`?frame=<id>`), once the board has loaded: how
 * the admin's list of every frame hands one over to its board. Renders nothing.
 */
export function FrameDeepLink({
  isLoaded,
  items,
  onOpen,
}: {
  isLoaded: boolean;
  items: BoardItem[];
  onOpen: (frameId: string) => void;
}) {
  const [params, setParams] = useSearchParams();
  const wanted = params.get("frame");
  const done = useRef(false);
  useEffect(() => {
    if (!(isLoaded && wanted) || done.current) {
      return;
    }
    done.current = true;
    const frame = items.find((i) => i.id === wanted && i.kind === "frame");
    // Dropped from the address either way, so a reload doesn't reopen it.
    setParams(
      (current) => {
        current.delete("frame");
        return current;
      },
      { replace: true }
    );
    if (frame) {
      requestFocus(frame);
      onOpen(frame.id);
    }
  }, [isLoaded, items, onOpen, setParams, wanted]);
  return null;
}
