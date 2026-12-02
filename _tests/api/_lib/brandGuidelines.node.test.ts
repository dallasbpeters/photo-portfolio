import { expect, it, vi } from "vitest";
import { EMPTY_KIT } from "../../../config/brandKit.js";

const prompts: string[] = [];
const replies: string[] = [];
vi.mock("../../../api/_lib/claudeVision.js", () => ({
  describeWithClaude: (_urls: string[], _system: string, prompt: string) => {
    prompts.push(prompt);
    return Promise.resolve(replies.shift() ?? "{}");
  },
}));

const { writeGuidelines } = await import(
  "../../../api/_lib/brandGuidelines.js"
);

const face = (name: string, role: string) => ({
  id: name,
  name,
  ref: `g:${name}`,
  role,
  weights: [400, 700],
});

const kit = {
  name: "viaskai",
  parentName: null,
  resolvedDoc: {
    ...EMPTY_KIT,
    typefaces: [
      face("Geist", "body"),
      face("Literata", "headline"),
      face("Space Mono", "mono"),
    ],
  },
  version: 1,
} as unknown as Parameters<typeof writeGuidelines>[0];

const reason = (name: string) => ({
  name,
  use: `${name} use`,
  why: `${name} why`,
});

it("names every face, the mono one too, and fills a face the analysis skipped", async () => {
  replies.push(
    JSON.stringify({
      positioning: "Evidence you can trace.",
      typography: {
        approach: "Two faces.",
        faces: [reason("Geist"), reason("Literata")],
        pairing: "",
      },
    }),
    JSON.stringify({ faces: [reason("Space Mono")] })
  );
  const out = await writeGuidelines(kit);
  expect(prompts[0]).toContain("Space Mono (mono)");
  expect(prompts[1]).toContain("Space Mono");
  expect(out.typography.faces.map((f) => f.name)).toEqual([
    "Geist",
    "Literata",
    "Space Mono",
  ]);
});
