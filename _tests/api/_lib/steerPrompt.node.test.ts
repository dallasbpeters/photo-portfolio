import { beforeEach, expect, it, vi } from "vitest";

const calls: { prompt: string; urls: string[] }[] = [];
let reply =
  '{"prompt": "a low-angle street at dusk", "change": "off studio white"}';
vi.mock("../../../api/_lib/claudeVision.js", () => ({
  describeWithClaude: (urls: string[], _system: string, prompt: string) => {
    calls.push({ prompt, urls });
    return Promise.resolve(reply);
  },
}));

const { parseSteered, steerPrompt } = await import(
  "../../../api/_lib/steerPrompt.js"
);

const R = "https://x.test/r.png";
const L = "https://x.test/l.png";

beforeEach(() => {
  calls.length = 0;
});

it("shows Claude the rejects first, then the likes, with the notes", async () => {
  const steered = await steerPrompt("a red bicycle", {
    liked: [{ url: L }],
    rejected: [{ note: "too studio", url: R }],
  });
  expect(steered).toEqual({
    change: "off studio white",
    prompt: "a low-angle street at dusk",
  });
  expect(calls[0]?.urls).toEqual([R, L]);
  expect(calls[0]?.prompt).toContain("a red bicycle");
  expect(calls[0]?.prompt).toContain("Rejected 1: too studio");
});

it("asks once for the same prompt and marks", async () => {
  const steer = { liked: [], rejected: [{ url: `${R}?once` }] };
  await steerPrompt("same", steer);
  await steerPrompt("same", steer);
  expect(calls).toHaveLength(1);
});

it("does nothing when steering is off or there are no rejects", async () => {
  expect(
    await steerPrompt("p", { liked: [{ url: L }], rejected: [] })
  ).toBeNull();
  expect(
    await steerPrompt("p", { liked: [], off: true, rejected: [{ url: R }] })
  ).toBeNull();
  expect(calls).toHaveLength(0);
});

it("fails the run rather than sending the old prompt, on a bad reply", async () => {
  reply = "no json";
  await expect(
    steerPrompt("bad", { liked: [], rejected: [{ url: `${R}?bad` }] })
  ).rejects.toThrow("steered prompt");
  expect(parseSteered('{"prompt": ""}')).toBeNull();
});
