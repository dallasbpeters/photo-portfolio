import { type DragEvent, useState } from "react";
import { toast } from "sonner";
import {
  GUIDE_PLATFORMS,
  type GuidePost,
  postKey,
} from "../../../../config/guideSocialPosts.js";
import { kitSocialApi } from "../../../services/socialPostService";
import { useKitPosts } from "../PostToAccount";
import {
  addDays,
  type CalendarEntry,
  calendarEntries,
  monthWeeks,
  movedTo,
  sameDay,
  unplanned,
  weekOf,
  weekStart,
} from "./calendarDates";
import "./SocialCalendar.css";

/**
 * The kit's posts on a calendar: planned ones (a date on the post, nothing
 * sent yet), ones scheduled with an account, and ones that went out or
 * failed. Drag a planned post to another day to change its date; drag a
 * scheduled one to move it with the network (Zernio). Posts with no date
 * wait beside it, to be dragged onto a day. A click opens the post.
 */

type View = "week" | "month";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DRAG = "application/x-social-post";

const KIND_WORD: Record<CalendarEntry["kind"], string> = {
  failed: "Failed",
  planned: "Planned",
  posted: "Posted",
  scheduled: "Scheduled",
};

const timeWord = (date: Date) =>
  date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

const titleOf = (view: View, anchor: Date) => {
  if (view === "month") {
    return anchor.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    });
  }
  const start = weekStart(anchor);
  const end = addDays(start, 6);
  const fmt = (d: Date) =>
    d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return `${fmt(start)} – ${fmt(end)} ${end.getFullYear()}`;
};

interface Dragged {
  key: string | null;
  sentId: string | null;
}

const canMove = (entry: CalendarEntry) =>
  entry.kind === "planned" || entry.sentId !== null;

export function SocialCalendar({
  kitId,
  onChange,
  onOpen,
  posts,
}: {
  kitId: string;
  onChange: (post: GuidePost, next: GuidePost) => Promise<void>;
  /** Shows the post (by its key) on the Posts tab. */
  onOpen: (key: string) => void;
  posts: GuidePost[];
}) {
  const { data: sent = [], mutate } = useKitPosts(kitId);
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  const now = new Date();
  const entries = calendarEntries(posts, sent);
  const waiting = unplanned(posts, entries);

  const move = async (drag: Dragged, day: Date) => {
    const entry = entries.find(
      (e) =>
        (drag.sentId && e.sentId === drag.sentId) ||
        (!drag.sentId && e.kind === "planned" && e.key === drag.key)
    );
    const post = posts.find((p) => postKey(p) === drag.key);
    const at = movedTo(day, entry?.at ?? null, now);
    if (!at) {
      toast.error("That day has passed. Pick one ahead.");
      return;
    }
    setBusy(true);
    try {
      if (drag.sentId) {
        const moved = await kitSocialApi.reschedule(
          kitId,
          drag.sentId,
          at.toISOString()
        );
        await mutate(
          (all) => all?.map((p) => (p.id === moved.id ? moved : p)),
          { revalidate: false }
        );
        toast.success("Moved: it goes out on the new day");
      } else if (post) {
        await onChange(post, { ...post, plannedFor: at.toISOString() });
        toast.success("Date saved");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't move it");
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (day: Date, data: string) => {
    try {
      const drag = JSON.parse(data) as Dragged;
      void move(drag, day);
    } catch {
      // Not one of ours.
    }
  };

  const dragProps = (drag: Dragged) => ({
    draggable: true,
    onDragStart: (e: DragEvent) =>
      e.dataTransfer.setData(DRAG, JSON.stringify(drag)),
  });

  const step = (by: number) =>
    setAnchor((a) =>
      view === "week"
        ? addDays(a, by * 7)
        : new Date(a.getFullYear(), a.getMonth() + by, 1)
    );

  const days =
    view === "week" ? weekOf(weekStart(anchor)) : monthWeeks(anchor).flat();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  return (
    <section aria-busy={busy} aria-label="Calendar" className="social-cal">
      <div className="social-cal__bar">
        <h2 className="social-cal__title">{titleOf(view, anchor)}</h2>
        <fieldset aria-label="View" className="social-cal__group">
          {(["week", "month"] as const).map((v) => (
            <button
              aria-pressed={view === v}
              className="social-cal__button"
              key={v}
              onClick={() => setView(v)}
              type="button"
            >
              {v === "week" ? "Week" : "Month"}
            </button>
          ))}
        </fieldset>
        <div className="social-cal__group">
          <button
            aria-label="Back"
            className="social-cal__button"
            onClick={() => step(-1)}
            type="button"
          >
            ‹
          </button>
          <button
            className="social-cal__button"
            onClick={() => setAnchor(new Date())}
            type="button"
          >
            Today
          </button>
          <button
            aria-label="Next"
            className="social-cal__button"
            onClick={() => step(1)}
            type="button"
          >
            ›
          </button>
        </div>
      </div>

      <div className="social-cal__scroll">
        <div className="social-cal__grid" data-view={view}>
          {DAYS.map((d) => (
            <span className="social-cal__head" key={d}>
              {d}
            </span>
          ))}
          {days.map((day) => (
            // biome-ignore lint/a11y/noStaticElementInteractions: dropping is a pointer shortcut; each post's Date field does the same by keyboard.
            // biome-ignore lint/a11y/noNoninteractiveElementInteractions: as above.
            <div
              className="social-cal__day"
              data-other={
                view === "month" && day.getMonth() !== anchor.getMonth()
              }
              data-past={day < today}
              data-today={sameDay(day, now)}
              key={day.toISOString()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                onDrop(day, e.dataTransfer.getData(DRAG));
              }}
            >
              <span className="social-cal__date">{day.getDate()}</span>
              {entries
                .filter((e) => sameDay(e.at, day))
                .map((e, i) => (
                  <button
                    className="social-cal__item"
                    data-kind={e.kind}
                    key={`${e.kind}-${e.sentId ?? e.key ?? i}-${e.at.getTime()}`}
                    onClick={() => e.key && onOpen(e.key)}
                    title={`${KIND_WORD[e.kind]} · ${e.label}${canMove(e) ? " · drag to move" : ""}`}
                    type="button"
                    {...(canMove(e)
                      ? dragProps({ key: e.key, sentId: e.sentId })
                      : {})}
                  >
                    <span className="social-cal__time">
                      {timeWord(e.at)} · {KIND_WORD[e.kind]}
                    </span>
                    <span className="social-cal__label">{e.label}</span>
                    {e.text ? (
                      <span className="social-cal__text">{e.text}</span>
                    ) : null}
                  </button>
                ))}
            </div>
          ))}
        </div>
      </div>

      <div className="social-cal__waiting">
        <h3 className="social-cal__heading">
          No date yet <span>{waiting.length}</span>
        </h3>
        {waiting.length ? (
          <ul className="social-cal__list">
            {waiting.map((p) => (
              <li key={postKey(p)}>
                <button
                  className="social-cal__item"
                  data-kind="waiting"
                  onClick={() => onOpen(postKey(p))}
                  title="Drag onto a day, or set its Date on the Posts tab"
                  type="button"
                  {...dragProps({ key: postKey(p), sentId: null })}
                >
                  <span className="social-cal__label">
                    {GUIDE_PLATFORMS[p.platform]}
                  </span>
                  {p.caption ? (
                    <span className="social-cal__text">{p.caption}</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="social-cal__empty">Every post has a day.</p>
        )}
      </div>
    </section>
  );
}
