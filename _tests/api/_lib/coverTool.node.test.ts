import { beforeEach, describe, expect, it, vi } from "vitest";

const runFalImage = vi.fn();
vi.mock("../../../api/_lib/fal.js", () => ({ runFalImage }));
vi.mock("../../../api/_lib/claudeVision.js", () => ({
  describeWithClaude: () => Promise.resolve("A door stands ajar."),
  visionReadable: () => true,
}));

const { coverRun, COVERS_PER_RUN, makeCoverTool, reserve } = await import(
  "../../../api/_lib/coverTool.js"
);
const { toolsFor } = await import("../../../api/_lib/agentTask.js");

const LATER = 240_000;
const inTime = () => coverRun(Date.now() + LATER);

/** A database that answers each statement by the words in it. */
const database = (rows: Record<string, unknown[]>) => {
  const asked: string[] = [];
  const sql = (strings: TemplateStringsArray) => {
    const text = strings.join("?");
    asked.push(text);
    const key = Object.keys(rows).find((words) => text.includes(words));
    return Promise.resolve(key ? rows[key] : []);
  };
  return { asked, sql: sql as never };
};

beforeEach(() => {
  runFalImage.mockReset();
  runFalImage.mockResolvedValue({
    description: null,
    height: null,
    url: "https://store.example.com/cover.png",
    width: null,
  });
});

describe("make_cover", () => {
  it("is given only to a task that asks for covers", () => {
    const names = (instruction: string) =>
      toolsFor(instruction, inTime()).map((t) => t.name);
    expect(names("Make two covers")).toContain("make_cover");
    expect(names("Tag new photos")).not.toContain("make_cover");
    expect(names("Discover duplicates")).not.toContain("make_cover");
  });

  it("draws, saves to the collection and counts the cost", async () => {
    const run = inTime();
    const { asked, sql } = database({
      "count(i.id)": [{ files: 2, id: "c1", name: "Story covers" }],
    });
    const made = await makeCoverTool(run).run({ idea: "trust" }, { sql });
    expect(made).toMatchObject({ savedTo: "Story covers" });
    expect(run).toMatchObject({ cents: 9, count: 1 });
    expect(asked.some((q) => q.includes("INSERT INTO collection_items"))).toBe(
      true
    );
  });

  it("pays for nothing when the collection isn't there", async () => {
    const { sql } = database({});
    await expect(
      makeCoverTool(inTime()).run(
        { collection: "Nowhere", idea: "trust" },
        { sql }
      )
    ).rejects.toThrow("No collection");
    expect(runFalImage).not.toHaveBeenCalled();
  });
});

describe("a run's limits", () => {
  it("stops at its number of covers", () => {
    const run = inTime();
    for (let i = 0; i < COVERS_PER_RUN; i += 1) {
      reserve(run, 9, Date.now());
    }
    expect(() => reserve(run, 9, Date.now())).toThrow("has made its");
  });

  it("stops before its money or its time runs out", () => {
    expect(() => reserve(inTime(), 150, Date.now())).toThrow("no money left");
    expect(() => reserve(coverRun(50_000), 9, 0)).toThrow("no time left");
  });
});
