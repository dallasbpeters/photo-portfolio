"use client";

import Link from "next/link";
import type { Draft } from "@/drafts/types";

/**
 * What a calendar day shows: posts scheduled for it (dragged to move),
 * posts that went out on it, and the open posting times still ahead.
 */

const timeWord = (date: Date) =>
  date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

const firstLine = (text: string) =>
  text.split("\n").find((l) => l.trim()) ?? "Untitled";

export function ScheduledItem({ draft }: { draft: Draft }) {
  const at = new Date(draft.scheduledFor ?? draft.updatedAt);
  return (
    <Link
      className="cal-item cal-item--scheduled"
      draggable
      href={`/drafts/${draft.id}`}
      onDragStart={(e) => e.dataTransfer.setData("text/draft", draft.id)}
      title="Drag to another day to move it"
    >
      <span className="cal-item__time">{timeWord(at)}</span>
      <span className="cal-item__text">{firstLine(draft.text)}</span>
    </Link>
  );
}

export function PostedItem({ draft }: { draft: Draft }) {
  const at = new Date(draft.postedAt ?? draft.updatedAt);
  return (
    <a
      className="cal-item cal-item--posted"
      href={draft.postUrl ?? `/drafts/${draft.id}`}
      rel="noopener"
      target={draft.postUrl ? "_blank" : undefined}
    >
      <span className="cal-item__time">{timeWord(at)}</span>
      <span className="cal-item__text">{firstLine(draft.text)}</span>
    </a>
  );
}

export function OpenSlot({ at }: { at: Date }) {
  return (
    <span className="cal-item cal-item--open">
      <span className="cal-item__time">{timeWord(at)}</span>
      <span className="cal-item__text">Open</span>
    </span>
  );
}

/** A draft waiting to go out: drag it to a day, or queue it. */
export function ReadyItem({
  busy,
  canQueue,
  draft,
  onQueue,
}: {
  busy: boolean;
  canQueue: boolean;
  draft: Draft;
  onQueue: () => void;
}) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: dragging is a pointer shortcut; Add to queue does the same by keyboard.
    <li
      className="ready__item"
      draggable
      onDragStart={(e) => e.dataTransfer.setData("text/draft", draft.id)}
      title="Drag onto a day"
    >
      <Link className="ready__text" href={`/drafts/${draft.id}`}>
        {firstLine(draft.text)}
      </Link>
      <button
        className="ready__queue"
        disabled={busy || !canQueue}
        onClick={onQueue}
        title={
          canQueue
            ? "Put it in the next free posting time"
            : "Add a posting time first"
        }
        type="button"
      >
        Add to queue
      </button>
    </li>
  );
}
