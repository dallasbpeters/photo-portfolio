import {
  GUIDE_PLATFORMS,
  type GuidePlatform,
  type GuidePost,
  postKey,
} from "../../../../config/guideSocialPosts.js";
import type { SocialPost } from "../../../../config/socialPost.js";

/**
 * The Social posts calendar's days and what sits on them: posts planned
 * for a day (a date on the post, nothing sent), posts scheduled with an
 * account, and posts that went out or failed. Weeks start on Monday.
 */

/** Monday 0 … Sunday 6. */
export const weekdayOf = (date: Date): number => (date.getDay() + 6) % 7;

const midnight = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const weekStart = (date: Date): Date => {
  const day = midnight(date);
  day.setDate(day.getDate() - weekdayOf(day));
  return day;
};

export const addDays = (date: Date, days: number): Date => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

export const weekOf = (start: Date): Date[] =>
  Array.from({ length: 7 }, (_, i) => addDays(start, i));

/** Whole weeks, Monday first, covering the month `date` is in. */
export const monthWeeks = (date: Date): Date[][] => {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  const weeks: Date[][] = [];
  for (let start = weekStart(first); start <= last; start = addDays(start, 7)) {
    weeks.push(weekOf(start));
  }
  return weeks;
};

export const sameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const DEFAULT_HOUR = 9;
/** Closer than this is too late to schedule for. */
const LEAD_MS = 5 * 60 * 1000;

/**
 * Where a post dropped on `day` lands: at its own time of day if it had
 * one, else 09:00. Null when that's already past.
 */
export const movedTo = (
  day: Date,
  keep: Date | null,
  now = new Date()
): Date | null => {
  const at = midnight(day);
  if (keep) {
    at.setHours(keep.getHours(), keep.getMinutes(), 0, 0);
  } else {
    at.setHours(DEFAULT_HOUR, 0, 0, 0);
  }
  return at.getTime() < now.getTime() + LEAD_MS ? null : at;
};

export type EntryKind = "planned" | "scheduled" | "posted" | "failed";

export interface CalendarEntry {
  at: Date;
  /** The post on the page it belongs to: its key. */
  key: string | null;
  kind: EntryKind;
  label: string;
  /** The sent post's id, for a scheduled one to be moved. */
  sentId: string | null;
  text: string;
}

const KIND_OF: Partial<Record<SocialPost["status"], EntryKind>> = {
  error: "failed",
  pending: "scheduled",
  posted: "posted",
  scheduled: "scheduled",
};

const platformOf = (kind: string | null): string =>
  kind && Object.hasOwn(GUIDE_PLATFORMS, kind)
    ? GUIDE_PLATFORMS[kind as GuidePlatform]
    : "";

/**
 * Everything the calendar shows. A planned post drops off once it is
 * scheduled or has gone out: the sent post shows instead.
 */
export const calendarEntries = (
  posts: readonly GuidePost[],
  sent: readonly SocialPost[]
): CalendarEntry[] => {
  const entries: CalendarEntry[] = [];
  const handled = new Set<string>();
  for (const p of sent) {
    const kind = KIND_OF[p.status];
    if (!kind) {
      continue;
    }
    const post = posts.find(
      (g) => g.frameId === p.frameId && g.platform === p.kind
    );
    if (post && (kind === "scheduled" || kind === "posted")) {
      handled.add(postKey(post));
    }
    entries.push({
      at: new Date(p.scheduledFor ?? p.createdAt),
      key: post ? postKey(post) : null,
      kind,
      label: platformOf(p.kind) || p.network,
      sentId: kind === "scheduled" && p.status === "scheduled" ? p.id : null,
      text: p.caption || post?.caption || "",
    });
  }
  for (const post of posts) {
    if (post.plannedFor && !handled.has(postKey(post))) {
      entries.push({
        at: new Date(post.plannedFor),
        key: postKey(post),
        kind: "planned",
        label: GUIDE_PLATFORMS[post.platform],
        sentId: null,
        text: post.caption ?? "",
      });
    }
  }
  return entries.sort((a, b) => a.at.getTime() - b.at.getTime());
};

/** Posts with no date and nothing sent: waiting to be put on a day. */
export const unplanned = (
  posts: readonly GuidePost[],
  entries: readonly CalendarEntry[]
): GuidePost[] => {
  const shown = new Set(entries.map((e) => e.key));
  return posts.filter((p) => !(p.plannedFor || shown.has(postKey(p))));
};
