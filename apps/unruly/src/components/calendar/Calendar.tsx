"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { sendDraft, unschedule } from "@/app/post-actions";
import { Alert } from "@/components/kit/Alert";
import {
  addDays,
  monthWeeks,
  movedTo,
  nextFreeSlot,
  type PostSlot,
  sameDay,
  slotsOn,
  weekOf,
  weekStart,
} from "@/drafts/calendar";
import type { Draft } from "@/drafts/types";
import { unwrap } from "@/lib/acted";
import {
  OpenSlot,
  PostedItem,
  ReadyItem,
  ScheduledItem,
} from "./CalendarItems";
import { PostingTimes } from "./PostingTimes";
import "./Calendar.css";

/**
 * The content calendar: a week or a month of the author's posts, as
 * Buffer shows them. Scheduled posts sit on their day and move by
 * dragging; posted ones show where they went out; open posting times show
 * what's free. Drafts ready to go wait beside it: dragged onto a day, or
 * put in the next free posting time. Everything goes out through the
 * author's own LinkedIn (post-actions), on its own, at its time.
 */

type View = "week" | "month";

const SHORT_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const monthTitle = (date: Date) =>
  date.toLocaleDateString("en-GB", { month: "long", year: "numeric" });

const weekTitle = (start: Date) => {
  const end = addDays(start, 6);
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `${fmt(start)} – ${fmt(end)} ${end.getFullYear()}`;
};

const onDay = (iso: string | null, day: Date) =>
  iso ? sameDay(new Date(iso), day) : false;

export function Calendar({
  drafts,
  slots,
}: {
  drafts: Draft[];
  slots: PostSlot[];
}) {
  const router = useRouter();
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(() => new Date());
  const [busy, start] = useTransition();
  const [message, setMessage] = useState<{
    error: boolean;
    text: string;
  } | null>(null);

  const scheduled = drafts.filter((d) => d.status === "scheduled");
  const posted = drafts.filter((d) => d.status === "posted");
  const ready = drafts.filter((d) => d.status === "draft" && d.text.trim());
  const taken = scheduled.map((d) => new Date(d.scheduledFor ?? 0));
  const now = new Date();

  const run = (job: () => Promise<string>) =>
    start(async () => {
      try {
        setMessage({ error: false, text: await job() });
        router.refresh();
      } catch (e) {
        setMessage({
          error: true,
          text: e instanceof Error ? e.message : "That didn't work.",
        });
      }
    });

  /** Sends it to go out at `at`; a scheduled one is taken back first. */
  const scheduleAt = (draft: Draft, at: Date) =>
    run(async () => {
      if (draft.status === "scheduled") {
        unwrap(await unschedule(draft.id));
      }
      unwrap(await sendDraft(draft.id, draft.text, at.toISOString()));
      return `Scheduled for ${at.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}.`;
    });

  const queue = (draft: Draft) => {
    const at = nextFreeSlot(slots, taken, now);
    if (at) {
      scheduleAt(draft, at);
    } else {
      setMessage({
        error: true,
        text: "No free posting time ahead. Add a time below.",
      });
    }
  };

  const drop = (day: Date, id: string) => {
    const draft = drafts.find((d) => d.id === id);
    if (!draft || draft.status === "posted") {
      return;
    }
    const keep = draft.scheduledFor ? new Date(draft.scheduledFor) : null;
    const at = movedTo(day, keep, slots, now);
    if (at) {
      scheduleAt(draft, at);
    } else {
      setMessage({ error: true, text: "That day has passed." });
    }
  };

  const step = (by: number) =>
    setAnchor((a) =>
      view === "week"
        ? addDays(a, by * 7)
        : new Date(a.getFullYear(), a.getMonth() + by, 1)
    );

  const weeks =
    view === "week" ? [weekOf(weekStart(anchor))] : monthWeeks(anchor);

  const dayCell = (day: Date) => {
    const past =
      day < new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const openSlots = slotsOn(slots, day).filter(
      (at) => at > now && !taken.some((t) => t.getTime() === at.getTime())
    );
    return (
      // biome-ignore lint/a11y/noStaticElementInteractions: dropping is a pointer shortcut; Add to queue and the draft's Schedule do the same by keyboard.
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions: as above.
      <div
        className="cal-day"
        data-other={view === "month" && day.getMonth() !== anchor.getMonth()}
        data-past={past}
        data-today={sameDay(day, now)}
        key={day.toISOString()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          drop(day, e.dataTransfer.getData("text/draft"));
        }}
      >
        <span className="cal-day__date">{day.getDate()}</span>
        {posted
          .filter((d) => onDay(d.postedAt, day))
          .map((d) => (
            <PostedItem draft={d} key={d.id} />
          ))}
        {scheduled
          .filter((d) => onDay(d.scheduledFor, day))
          .map((d) => (
            <ScheduledItem draft={d} key={d.id} />
          ))}
        {openSlots.map((at) => (
          <OpenSlot at={at} key={at.toISOString()} />
        ))}
      </div>
    );
  };

  const title =
    view === "week" ? weekTitle(weekStart(anchor)) : monthTitle(anchor);

  return (
    <div className="calendar">
      <div className="calendar__bar">
        <h2 className="calendar__title">{title}</h2>
        <fieldset aria-label="View" className="calendar__views">
          {(["week", "month"] as const).map((v) => (
            <button
              aria-pressed={view === v}
              className="calendar__view"
              key={v}
              onClick={() => setView(v)}
              type="button"
            >
              {v === "week" ? "Week" : "Month"}
            </button>
          ))}
        </fieldset>
        <div className="calendar__step">
          <button
            aria-label={view === "week" ? "Last week" : "Last month"}
            className="calendar__arrow"
            onClick={() => step(-1)}
            type="button"
          >
            ‹
          </button>
          <button
            className="calendar__today"
            onClick={() => setAnchor(new Date())}
            type="button"
          >
            Today
          </button>
          <button
            aria-label={view === "week" ? "Next week" : "Next month"}
            className="calendar__arrow"
            onClick={() => step(1)}
            type="button"
          >
            ›
          </button>
        </div>
      </div>
      {message ? (
        <Alert variant={message.error ? "danger" : undefined}>
          {message.text}
        </Alert>
      ) : null}
      {slots.length === 0 ? (
        <p className="hint">
          No posting times yet. Add some below; Add to queue fills the next free
          one.
        </p>
      ) : null}
      <div className="cal-scroll">
        <div className="cal-grid" data-view={view}>
          {SHORT_DAYS.map((d) => (
            <span className="cal-grid__head" key={d}>
              {d}
            </span>
          ))}
          {weeks.flat().map(dayCell)}
        </div>
      </div>
      <div className="calendar__below">
        <section aria-label="Ready to post" className="cal-panel">
          <h3 className="cal-panel__label">
            Ready to post{" "}
            <span className="cal-panel__count">{ready.length}</span>
          </h3>
          {ready.length ? (
            <ul className="ready__list">
              {ready.map((d) => (
                <ReadyItem
                  busy={busy}
                  canQueue={slots.length > 0}
                  draft={d}
                  key={d.id}
                  onQueue={() => queue(d)}
                />
              ))}
            </ul>
          ) : (
            <p className="hint">
              No drafts waiting. Write one on the Desk, then drag it onto a day.
            </p>
          )}
        </section>
        <PostingTimes onSaved={() => router.refresh()} slots={slots} />
      </div>
    </div>
  );
}
