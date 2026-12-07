import { expect, it } from "vitest";
import {
  ANGLES,
  firstDraft,
} from "../../../../../apps/unruly/src/drafts/angles";
import {
  canPost,
  checksFor,
} from "../../../../../apps/unruly/src/drafts/checks";
import type { Story } from "../../../../../apps/unruly/src/stories/model";

/** A first draft leaves gaps for the author; a post can't go out with them. */

const story: Story = {
  id: "s",
  image: null,
  pattern: false,
  pile: null,
  publishedAt: "2026-12-07",
  sources: [],
  summary: "Robots got cheaper. Nobody says by how much.",
  title: "Robots got cheaper",
  topic: null,
  trust: "Reporting",
  url: null,
};
const options = { never: ["Acme"], sourceTitle: story.title };

it("starts every angle from the story's own words, with gaps to fill", () => {
  for (const angle of ANGLES) {
    const draft = firstDraft(story, angle.id);
    expect(draft).toContain("Robots got cheaper.");
    expect(draft).toContain("[");
    expect(canPost(checksFor(draft, options))).toBe(false);
  }
});

it("lets a filled post go, and stops one naming what never goes in", () => {
  const filled =
    "Robots got cheaper.\n\nWe saw it too.\n\nSource: Robots got cheaper";
  expect(canPost(checksFor(filled, options))).toBe(true);
  const named = `${filled}\n\nAs Acme told us.`;
  const checks = checksFor(named, options);
  expect(canPost(checks)).toBe(false);
  expect(checks.find((c) => c.id === "never")?.text).toContain("Acme");
});

it("stops a post over LinkedIn's limit", () => {
  const long = `Source: x ${"a".repeat(3001)}`;
  expect(checksFor(long, options).find((c) => c.id === "length")?.level).toBe(
    "block"
  );
});
