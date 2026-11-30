import { describe, expect, it } from "vitest";
import {
  cleanNotes,
  MAX_NOTE_CHARS,
  MAX_NOTES,
  memoryPrompt,
  titleOf,
  withNote,
} from "../../config/agentMemory";

const NOW = "2026-11-29T12:00:00.000Z";

describe("the canvas agent's memory", () => {
  it("keeps well-formed notes only, one per id, clipped", () => {
    const notes = cleanNotes([
      { at: NOW, id: "n1", text: "  The cover   frame is for Facebook  " },
      { id: "n1", text: "Second copy wins" },
      { id: "bad id!", text: "dropped" },
      { id: "n2", text: "" },
      "junk",
      { id: "n3", text: "x".repeat(MAX_NOTE_CHARS + 50) },
    ]);
    expect(notes.map((n) => n.id)).toEqual(["n1", "n3"]);
    expect(notes[0]?.text).toBe("Second copy wins");
    expect(notes[1]?.text).toHaveLength(MAX_NOTE_CHARS);
  });

  it("adds a note, rewrites one in place, and drops the oldest when full", () => {
    const one = withNote([], "Viaskai is the brand", "n1", NOW);
    const fixed = withNote(one, "Viaskai, not Viaskai AI", "n2", NOW, "n1");
    expect(fixed).toEqual([
      { at: NOW, id: "n1", text: "Viaskai, not Viaskai AI" },
    ]);
    expect(() => withNote(one, "x", "n2", NOW, "nope")).toThrow("no note");
    expect(() => withNote(one, "   ", "n2", NOW)).toThrow("words");
    let full = one;
    for (let i = 0; i < MAX_NOTES + 3; i += 1) {
      full = withNote(full, `note ${i}`, `m${i}`, NOW);
    }
    expect(full).toHaveLength(MAX_NOTES);
    expect(full[0]?.text).toBe("note 3");
  });

  it("names a chat by the person's first words", () => {
    expect(
      titleOf([
        { parts: [{ text: "hi", type: "text" }], role: "assistant" },
        {
          parts: [{ text: "Make the   Facebook event frame", type: "text" }],
          role: "user",
        },
      ])
    ).toBe("Make the Facebook event frame");
    expect(titleOf([])).toBe("Untitled chat");
  });

  it("tells the agent its notes and the earlier chats, or that it has none", () => {
    const text = memoryPrompt(
      [{ at: NOW, id: "n1", text: "The left column is the carousel" }],
      [{ id: "t", title: "Carousel for launch", updatedAt: NOW }]
    );
    expect(text).toContain("- n1: The left column is the carousel");
    expect(text).toContain("2026-11-29: Carousel for launch");
    expect(memoryPrompt([], [])).toContain("no notes");
  });
});
