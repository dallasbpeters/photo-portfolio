import { describe, expect, it } from "vitest";
import type { GuidePost } from "../../../../../config/guideSocialPosts.js";
import type { SocialPost } from "../../../../../config/socialPost.js";
import {
  calendarEntries,
  monthWeeks,
  movedTo,
  unplanned,
  weekStart,
} from "../../../../../src/components/socialPosts/calendar/calendarDates";

const post = (frameId: string, extra: Partial<GuidePost> = {}): GuidePost => ({
  boardId: "b1",
  frameId,
  platform: "instagram-post",
  ...extra,
});

const sent = (extra: Partial<SocialPost>): SocialPost => ({
  accountId: "a",
  boardId: "b1",
  byHand: false,
  caption: "Hello",
  createdAt: "2026-12-01T10:00:00.000Z",
  error: null,
  frameId: "f1",
  id: "s1",
  imageUrl: "",
  kind: "instagram-post",
  network: "instagram",
  postUrl: null,
  scheduledFor: null,
  status: "posted",
  ...extra,
});

describe("the social calendar's days", () => {
  it("starts weeks on Monday and covers whole months", () => {
    expect(weekStart(new Date(2026, 11, 13)).getDate()).toBe(7);
    const weeks = monthWeeks(new Date(2026, 11, 9));
    expect(weeks[0]?.[0]?.getDate()).toBe(30);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it("moves a post to a day, keeping its time, never into the past", () => {
    const now = new Date(2026, 11, 9, 12, 0);
    const keep = new Date(2026, 11, 1, 15, 30);
    const at = movedTo(new Date(2026, 11, 11), keep, now);
    expect([at?.getDate(), at?.getHours(), at?.getMinutes()]).toEqual([
      11, 15, 30,
    ]);
    expect(movedTo(new Date(2026, 11, 10), null, now)?.getHours()).toBe(9);
    expect(movedTo(new Date(2026, 11, 9), null, now)).toBeNull();
  });
});

describe("what the calendar shows", () => {
  it("shows a planned post until it is scheduled or sent", () => {
    const posts = [
      post("f1", { plannedFor: "2026-12-10T09:00:00.000Z" }),
      post("f2", { plannedFor: "2026-12-11T09:00:00.000Z" }),
      post("f3"),
    ];
    const entries = calendarEntries(posts, [
      sent({ scheduledFor: "2026-12-12T09:00:00.000Z", status: "scheduled" }),
    ]);
    expect(entries.map((e) => [e.kind, e.key?.split(":")[1]])).toEqual([
      ["planned", "f2"],
      ["scheduled", "f1"],
    ]);
    expect(entries[1]?.sentId).toBe("s1");
    expect(unplanned(posts, entries).map((p) => p.frameId)).toEqual(["f3"]);
  });

  it("keeps a failed send beside the plan, and leaves cancelled ones out", () => {
    const posts = [post("f1", { plannedFor: "2026-12-10T09:00:00.000Z" })];
    const entries = calendarEntries(posts, [
      sent({ id: "x", status: "error" }),
      sent({ id: "y", status: "cancelled" }),
    ]);
    expect(entries.map((e) => e.kind)).toEqual(["failed", "planned"]);
  });
});
