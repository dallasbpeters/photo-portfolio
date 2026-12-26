import { afterEach, expect, it, vi } from "vitest";
import {
  pacer,
  QUIET_MS,
  quietly,
  SETTLE_MS,
} from "../../../../boards/brand/kitSync/pace";

afterEach(() => {
  vi.useRealTimers();
});

it("ignores the folder changes a pass makes, during it and just after", () => {
  const pace = pacer();
  expect(pace.wants(0)).toBe(true);
  pace.started();
  expect(pace.wants(1000)).toBe(false);
  pace.ended(2000);
  expect(pace.wants(2000 + SETTLE_MS - 1)).toBe(false);
  expect(pace.wants(2000 + SETTLE_MS)).toBe(true);
});

it("runs once a folder goes quiet, not once per file", () => {
  vi.useFakeTimers();
  const run = vi.fn();
  const changed = quietly<string>(run);
  for (const _ of Array.from({ length: 10 })) {
    changed.call("Acme");
    vi.advanceTimersByTime(QUIET_MS / 2);
  }
  changed.call("Other");
  expect(run).not.toHaveBeenCalled();
  vi.advanceTimersByTime(QUIET_MS);
  expect(run.mock.calls).toEqual([["Acme"], ["Other"]]);
  changed.call("Acme");
  changed.stop();
  vi.advanceTimersByTime(QUIET_MS);
  expect(run).toHaveBeenCalledTimes(2);
});
