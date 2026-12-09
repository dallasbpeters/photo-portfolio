import { expect, it } from "vitest";
import {
  cleanSlots,
  monthWeeks,
  movedTo,
  nextFreeSlot,
  weekStart,
} from "../../../../../apps/unruly/src/drafts/calendar";

/** The content calendar's dates, in the browser's own time zone. */

// A Wednesday morning.
const NOW = new Date(2026, 11, 9, 10, 0);

it("keeps valid posting times, each once, in week order", () => {
  expect(
    cleanSlots([
      { day: 3, time: "09:00" },
      { day: 1, time: "12:30" },
      { day: 1, time: "12:30" },
      { day: 7, time: "09:00" },
      { day: 2, time: "25:00" },
      "x",
    ])
  ).toEqual([
    { day: 1, time: "12:30" },
    { day: 3, time: "09:00" },
  ]);
});

it("starts weeks on Monday and covers a month in whole weeks", () => {
  expect(weekStart(NOW)).toEqual(new Date(2026, 11, 7));
  const weeks = monthWeeks(NOW);
  expect(weeks[0]?.[0]).toEqual(new Date(2026, 10, 30));
  expect(weeks.at(-1)?.[6]?.getTime()).toBeGreaterThanOrEqual(
    new Date(2026, 11, 31).getTime()
  );
  expect(weeks.every((w) => w.length === 7)).toBe(true);
});

it("finds the next free posting time, skipping one already taken", () => {
  // Wednesday 09:00 has passed; Thursday 09:00 is taken.
  const slots = [
    { day: 2, time: "09:00" },
    { day: 3, time: "09:00" },
    { day: 4, time: "15:00" },
  ];
  expect(nextFreeSlot(slots, [new Date(2026, 11, 10, 9, 0)], NOW)).toEqual(
    new Date(2026, 11, 11, 15, 0)
  );
  expect(nextFreeSlot([], [], NOW)).toBeNull();
});

it("keeps a moved post's time of day, or finds one still ahead", () => {
  const keep = new Date(2026, 11, 8, 8, 30);
  expect(movedTo(new Date(2026, 11, 12), keep, [], NOW)).toEqual(
    new Date(2026, 11, 12, 8, 30)
  );
  // Today at 08:30 has passed; today's 14:00 posting time hasn't.
  expect(
    movedTo(new Date(2026, 11, 9), keep, [{ day: 2, time: "14:00" }], NOW)
  ).toEqual(new Date(2026, 11, 9, 14, 0));
  expect(movedTo(new Date(2026, 11, 1), keep, [], NOW)).toBeNull();
});
