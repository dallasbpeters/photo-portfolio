import { HugeiconsIcon } from "@hugeicons/react";
import ThumbsDownIcon from "@hugeicons-pro/core-stroke-standard/ThumbsDownIcon";
import ThumbsUpIcon from "@hugeicons-pro/core-stroke-standard/ThumbsUpIcon";
import { useState } from "react";
import {
  configWithSteer,
  markOf,
  type Steer,
  type SteerMarkKind,
  steering,
  steerOf,
  withMark,
} from "../../../config/steer.js";
import type { BoardItem, BoardItemVariation } from "../../types";
import "./SteerBar.css";

/**
 * Marking a version "not this" or "more like this", and what steering did.
 *
 * Under the picture it is about, on the node (state shown where it happens):
 * the two marks for the version on show, a note on why, and a line saying
 * how many rejects the next run steers away from and what the last run
 * moved. The next run has Claude rewrite the prompt (api/_lib/steerPrompt.ts).
 */

/** What the last run's steering moved, from its provenance stamp. */
const lastChange = (item: BoardItem): string | null => {
  const stamp = (item.result as { provenance?: { steered?: unknown } } | null)
    ?.provenance;
  return typeof stamp?.steered === "string" ? stamp.steered : null;
};

function MarkButton({
  active,
  kind,
  onClick,
}: {
  active: boolean;
  kind: SteerMarkKind;
  onClick: () => void;
}) {
  const label = kind === "rejected" ? "Not this" : "More like this";
  return (
    <button
      aria-pressed={active}
      className={`steer-bar__mark steer-bar__mark--${kind}`}
      onClick={onClick}
      onPointerDown={(e) => e.stopPropagation()}
      title={
        kind === "rejected"
          ? "The next run moves away from this picture"
          : "The next run moves toward this picture"
      }
      type="button"
    >
      <HugeiconsIcon
        icon={kind === "rejected" ? ThumbsDownIcon : ThumbsUpIcon}
        size={13}
      />
      {label}
    </button>
  );
}

function MarkNote({
  mark,
  onCommit,
  onNoteChange,
  value,
}: {
  mark: SteerMarkKind;
  onCommit: () => void;
  onNoteChange: (note: string) => void;
  value: string;
}) {
  const rejected = mark === "rejected";
  return (
    <input
      aria-label={rejected ? "Why not this one" : "What is good"}
      className="steer-bar__note"
      maxLength={200}
      onBlur={onCommit}
      onChange={(e) => onNoteChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.currentTarget.blur();
        }
      }}
      onPointerDown={(e) => e.stopPropagation()}
      placeholder={
        rejected ? "Why not? (too glossy, no people…)" : "What works?"
      }
      value={value}
    />
  );
}

function SteerStatus({
  onSave,
  steer,
}: {
  onSave: (next: Steer) => void;
  steer: Steer;
}) {
  const count = steer.rejected.length;
  const plural = count === 1 ? "" : "s";
  return (
    <p className="steer-bar__status">
      <span className="steer-bar__count">
        {steering(steer)
          ? `Next run steers away from ${count} reject${plural}`
          : `Steering off · ${count} reject${plural} kept`}
      </span>
      <button
        className="steer-bar__switch"
        onClick={() => onSave({ ...steer, off: !steer.off })}
        onPointerDown={(e) => e.stopPropagation()}
        type="button"
      >
        {steer.off ? "Turn on" : "Turn off"}
      </button>
    </p>
  );
}

export function SteerBar({
  config,
  image,
  item,
  onConfigChange,
}: {
  config: Record<string, unknown>;
  /** The version on show; the marks are about it. */
  image: BoardItemVariation | undefined;
  item: BoardItem;
  onConfigChange: (config: Record<string, unknown>) => void;
}) {
  const steer = steerOf(config);
  const [note, setNote] = useState<string | null>(null);
  const save = (next: Steer) => onConfigChange(configWithSteer(config, next));
  const mark = image ? markOf(steer, image.url) : null;
  const shownNote =
    note ??
    [...steer.rejected, ...steer.liked].find((m) => m.url === image?.url)
      ?.note ??
    "";
  const toggle = (kind: SteerMarkKind) => {
    if (image) {
      setNote(null);
      save(withMark(steer, image.url, mark === kind ? null : kind));
    }
  };
  const count = steer.rejected.length;
  const change = lastChange(item);
  if (!image && count === 0) {
    return null;
  }
  return (
    <div className="steer-bar">
      {image ? (
        <div className="steer-bar__row">
          <MarkButton
            active={mark === "rejected"}
            kind="rejected"
            onClick={() => toggle("rejected")}
          />
          <MarkButton
            active={mark === "liked"}
            kind="liked"
            onClick={() => toggle("liked")}
          />
        </div>
      ) : null}
      {image && mark ? (
        <MarkNote
          mark={mark}
          onCommit={() => {
            if (note !== null) {
              save(withMark(steer, image.url, mark, note));
              setNote(null);
            }
          }}
          onNoteChange={setNote}
          value={shownNote}
        />
      ) : null}
      {count > 0 ? <SteerStatus onSave={save} steer={steer} /> : null}
      {change ? <p className="steer-bar__change">Last run: {change}</p> : null}
    </div>
  );
}
