import { beforeEach, expect, it, vi } from "vitest";
import {
  cleanUp,
  emptyGone,
  GRACE_MS,
  noteMissing,
} from "../../../../boards/brand/kitSync/deliverableCleanup";
import { recordOf } from "../../../../boards/brand/kitSync/deliverableRecord";

const forget = vi.fn();
vi.mock("../../../../services/frameRefsApi", () => ({
  frameRefsApi: { forget: (...args: unknown[]) => forget(...args) },
}));

const parts = () => ({
  list: vi.fn(),
  read: vi.fn(),
  remove: vi.fn(
    async (_kit: string, _part: string, _name: string) => undefined
  ),
  saveManifest: vi.fn(),
  write: vi.fn(),
});

beforeEach(() => {
  forget.mockReset();
  forget.mockResolvedValue({ decks: 1, kits: 1 });
});

it("waits an hour for a missing frame, then lets it go", () => {
  const record = recordOf({});
  const now = Date.now();
  const gone = emptyGone();
  expect(noteMissing(record, gone, "b", "f", "b:f", now)).toBe(false);
  expect(gone.live.has("b:f")).toBe(true);
  const later = emptyGone();
  expect(noteMissing(record, later, "b", "f", "b:f", now + GRACE_MS)).toBe(
    true
  );
  expect(later.items.get("b")).toEqual(["f"]);
});

it("forgets gone designs and trashes only files whose design is gone", async () => {
  const record = recordOf({
    exports: {
      "card.pdf": { sha: "1", source: "b:kept" },
      "flyer.pdf": { sha: "2", source: "b:deleted" },
      "letter.pdf": { sha: "5", source: "stationery:s1" },
      "moved.pdf": { sha: "3", source: "old:frame" },
      "shaky.pdf": { sha: "4", source: "offline:frame" },
    },
    missing: { "b:deleted": new Date(0).toISOString() },
  });
  const gone = emptyGone();
  gone.live.add("b:kept");
  gone.live.add("stationery:s1");
  gone.unsure.add("offline");
  gone.items.set("b", ["deleted"]);
  gone.boards.add("dead");
  const p = parts();
  const out = await cleanUp(p, "Kit", record, gone, new Set());
  expect(forget).toHaveBeenCalledWith("dead", []);
  expect(forget).toHaveBeenCalledWith("b", ["deleted"]);
  expect(p.remove.mock.calls.map((c) => c[2]).sort()).toEqual([
    "flyer.pdf",
    "moved.pdf",
  ]);
  expect(Object.keys(record.exports).sort()).toEqual([
    "card.pdf",
    "letter.pdf",
    "shaky.pdf",
  ]);
  expect(record.missing).toEqual({});
  expect(out.failed).toEqual([]);
});

it("keeps a design's file when the server couldn't forget it", async () => {
  forget.mockRejectedValue(new Error("offline"));
  const record = recordOf({
    exports: { "flyer.pdf": { sha: "2", source: "b:deleted" } },
    missing: { "b:deleted": new Date(0).toISOString() },
  });
  const gone = emptyGone();
  gone.items.set("b", ["deleted"]);
  const p = parts();
  const out = await cleanUp(p, "Kit", record, gone, new Set());
  expect(p.remove).not.toHaveBeenCalled();
  expect(record.missing["b:deleted"]).toBeDefined();
  expect(out.failed).toHaveLength(1);
});
