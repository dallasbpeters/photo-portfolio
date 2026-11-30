import { beforeEach, expect, it, vi } from "vitest";

/** The images waiting, and what describing one does. */
let waiting: { id: string; url: string }[] = [];
let answer: (url: string) => Promise<string> = () => Promise.resolve("");

vi.mock("../../../api/_lib/claudeVision.js", () => ({
  describeWithClaude: (urls: string[]) => answer(urls[0] ?? ""),
}));
vi.mock("../../../api/_lib/orm.js", () => {
  // `where` is awaited as it is (a count) or followed by `limit` (a list):
  // a real promise, with `limit` on it.
  const chain = (rows: () => unknown[]) => ({
    from: () => ({
      where: () =>
        Object.assign(Promise.resolve(rows()), {
          limit: () => Promise.resolve(rows()),
        }),
    }),
  });
  return {
    getDb: () => ({
      select: (shape: Record<string, unknown>) =>
        chain(() =>
          "n" in shape ? [{ n: waiting.length }] : waiting.slice(0, 8)
        ),
      update: () => ({
        set: () => ({
          where: () => {
            waiting = waiting.slice(1);
            return Promise.resolve();
          },
        }),
      }),
    }),
    schema: {
      collectionItems: { aiDescription: "a", id: "i", kind: "k", url: "u" },
      photos: { aiDescription: "a", id: "i", url: "u" },
    },
  };
});

const { describePending } = await import("../../../api/_lib/imageDescribe.js");

beforeEach(() => {
  waiting = Array.from({ length: 3 }, (_, i) => ({ id: `${i}`, url: `${i}` }));
});

it("says why, when no image could be described at all", async () => {
  answer = () => Promise.reject(new Error("Claude is not configured"));
  const step = await describePending();
  expect(step.done).toBe(0);
  expect(step.error).toBe("Claude is not configured");
});

it("counts unreadable images as done, so the loop goes on", async () => {
  answer = () => Promise.reject(new Error("Image analysis failed (400): bad"));
  const step = await describePending();
  expect(step.described).toBe(0);
  expect(step.done).toBeGreaterThan(0);
  expect(step.error).toBeUndefined();
});
