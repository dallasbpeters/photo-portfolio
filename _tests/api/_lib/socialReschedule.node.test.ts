import { describe, expect, it } from "vitest";
import { rescheduleTime } from "../../../api/_lib/socialReschedule";

const NOW = Date.parse("2026-12-09T12:00:00.000Z");

describe("moving a scheduled post", () => {
  it("takes a time ahead, within a year", () => {
    const at = rescheduleTime("2026-12-12T09:00:00.000Z", NOW);
    expect(at instanceof Date && at.toISOString()).toBe(
      "2026-12-12T09:00:00.000Z"
    );
  });

  it("says why it can't use a past, far or broken time", () => {
    expect(rescheduleTime("2026-12-09T11:00:00.000Z", NOW)).toBe(
      "Pick a time that hasn't passed."
    );
    expect(rescheduleTime("2028-01-01T00:00:00.000Z", NOW)).toBe(
      "Pick a time within a year."
    );
    expect(rescheduleTime("soon", NOW)).toBe("That time can't be used.");
  });
});
