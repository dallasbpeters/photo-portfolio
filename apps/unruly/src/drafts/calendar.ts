/**
 * The content calendar's dates: the author's posting times (the queue, as
 * Buffer has it), the week and month a calendar shows, and the next free
 * time in the queue. Plain, in the browser's own time zone, so it is
 * tested without a clock or a database.
 */

/** One regular posting time: a weekday (0 Monday … 6 Sunday) and "HH:MM". */
export interface PostSlot {
  day: number;
  time: string;
}

export const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MAX_SLOTS = 28;
/** A slot closer than this is past: there'd be no time to send it. */
const LEAD_MS = 5 * 60 * 1000;
/** How far ahead the queue looks for a free time. */
const LOOK_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The posting times as stored: valid, each once, in week order. */
export const cleanSlots = (value: unknown): PostSlot[] => {
  const seen = new Set<string>();
  const slots: PostSlot[] = [];
  for (const raw of Array.isArray(value) ? value : []) {
    const { day, time } = (raw ?? {}) as { day?: unknown; time?: unknown };
    if (
      !(typeof day === "number" && Number.isInteger(day) && day >= 0 && day < 7)
    ) {
      continue;
    }
    if (!(typeof time === "string" && TIME.test(time))) {
      continue;
    }
    const key = `${day} ${time}`;
    if (!seen.has(key) && slots.length < MAX_SLOTS) {
      seen.add(key);
      slots.push({ day, time });
    }
  }
  return slots.sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
};

/** Monday is 0, as the slots count. */
export const weekdayOf = (date: Date): number => (date.getDay() + 6) % 7;

const midnight = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** The Monday of the week `date` is in, at midnight. */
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

/** The seven days of the week starting `start`. */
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

/** `day` at "HH:MM". */
export const atTime = (day: Date, time: string): Date => {
  const [h = "0", m = "0"] = time.split(":");
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    Number(h),
    Number(m)
  );
};

/** "HH:MM" of a date, as a slot writes it. */
export const timeOf = (date: Date): string =>
  `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

/** The posting times that fall on `day`, as dates. */
export const slotsOn = (slots: readonly PostSlot[], day: Date): Date[] =>
  slots.filter((s) => s.day === weekdayOf(day)).map((s) => atTime(day, s.time));

/**
 * The next posting time after `now` that no post already has: what "Add
 * to queue" schedules for. Null with no posting times, or none free in
 * the next three months.
 */
export const nextFreeSlot = (
  slots: readonly PostSlot[],
  taken: readonly Date[],
  now: Date = new Date()
): Date | null => {
  if (slots.length === 0) {
    return null;
  }
  const busy = new Set(taken.map((d) => Math.floor(d.getTime() / 60_000)));
  const from = now.getTime() + LEAD_MS;
  for (let i = 0; i <= LOOK_DAYS; i += 1) {
    const day = addDays(midnight(now), i);
    for (const at of slotsOn(slots, day)) {
      if (at.getTime() > from && !busy.has(Math.floor(at.getTime() / 60_000))) {
        return at;
      }
    }
  }
  return null;
};

/**
 * A post moved to `day` on the calendar: the same time of day, or, if that
 * has passed, the day's first posting time, else 09:00 when still ahead.
 */
export const movedTo = (
  day: Date,
  keep: Date | null,
  slots: readonly PostSlot[],
  now: Date = new Date()
): Date | null => {
  const choices = [
    ...(keep ? [atTime(day, timeOf(keep))] : []),
    ...slotsOn(slots, day),
    atTime(day, "09:00"),
  ];
  return choices.find((at) => at.getTime() > now.getTime() + LEAD_MS) ?? null;
};

export const DAY_LENGTH_MS = DAY_MS;
