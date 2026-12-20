import { describe, expect, it, vi } from "vitest";
import {
  editedDoc,
  mergeList,
  PROPOSAL_TOOLS,
} from "../../../api/_lib/mcpProposalTools.js";

vi.mock("../../../api/_lib/db.js", () => ({ getSql: () => ({}) }));

const stored = {
  packages: [
    { id: "a", name: "Small", price: "$1,000", recommended: true },
    { id: "b", name: "Large", price: "$5,000" },
  ],
  sections: [
    { body: { content: [], type: "doc" }, heading: "How I work", id: "s1" },
  ],
  summary: "Old summary",
  terms: ["One"],
};

describe("mergeList", () => {
  it("keeps fields the call left out, matched by position", () => {
    const out = mergeList(stored.packages, [{}, { price: "$6,000" }]);
    expect(out).toEqual([
      stored.packages[0],
      { id: "b", name: "Large", price: "$6,000" },
    ]);
  });

  it("matches by id before position", () => {
    const out = mergeList(stored.packages, [{ id: "b", price: "$7,000" }]);
    expect(out).toEqual([{ id: "b", name: "Large", price: "$7,000" }]);
  });

  it("leaves the list alone when none is given", () => {
    expect(mergeList(stored.packages, undefined)).toBeNull();
  });
});

describe("editedDoc", () => {
  it("changes only what was given", () => {
    const doc = editedDoc(stored, {
      options: [{ id: "a", price: "$1,200" }],
      summary: "New summary",
    });
    expect(doc.summary).toBe("New summary");
    expect(doc.packages).toHaveLength(1);
    expect(doc.packages[0]).toMatchObject({
      id: "a",
      name: "Small",
      price: "$1,200",
      recommended: true,
    });
    expect(doc.sections[0]?.body).toEqual({ content: [], type: "doc" });
    expect(doc.terms).toEqual(["One"]);
  });

  it("keeps a section's rich body when only the heading changes", () => {
    const doc = editedDoc(stored, { sections: [{ heading: "Process" }] });
    expect(doc.sections[0]).toEqual({
      body: { content: [], type: "doc" },
      heading: "Process",
      id: "s1",
    });
  });

  it("replaces terms and drops a bad date", () => {
    const doc = editedDoc(stored, { terms: ["Two"], validUntil: "soon" });
    expect(doc.terms).toEqual(["Two"]);
    expect(doc.validUntil).toBe("");
  });
});

describe("update_proposal", () => {
  it("is a write tool", () => {
    expect(PROPOSAL_TOOLS[0]).toMatchObject({
      name: "update_proposal",
      writes: true,
    });
  });
});
