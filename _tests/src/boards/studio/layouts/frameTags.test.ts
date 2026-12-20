import { describe, expect, it } from "vitest";
import {
  roleOfText,
  withCopyRoles,
  withPaletteLinks,
} from "../../../../../src/boards/studio/layouts/frameTags";
import type { BoardItem } from "../../../../../src/types";

const words = {
  body: "The decisions that depend on it should keep pace.",
  cta: "Learn more",
  handle: "viask.ai",
  headline: "Research moves fast.",
  kicker: "VIASKAI",
};

describe("roleOfText", () => {
  it("labels a text by the line whose words it shows", () => {
    expect(roleOfText("Research moves fast.", words)).toBe("headline");
    expect(roleOfText("RESEARCH MOVES FAST.", words)).toBe("headline");
    expect(roleOfText("Learn more", words)).toBe("cta");
    expect(roleOfText("viask.ai", words)).toBe("handle");
  });

  it("labels a piece of a line set in pieces, and leaves a stranger alone", () => {
    expect(roleOfText("Research moves", words)).toBe("headline");
    expect(roleOfText("01 / 05", words)).toBeNull();
  });
});

describe("frame items", () => {
  const text = (body: string, color: string) =>
    ({
      body,
      config: {},
      id: body,
      kind: "text",
      textStyle: { color },
    }) as unknown as BoardItem;

  it("labels each text layer with its job", () => {
    const [head] = withCopyRoles(
      [text("Research moves fast.", "#000000")],
      words
    );
    expect(head?.config?.copyRole).toBe("headline");
  });

  it("links a brand color to its token, and leaves the rest", () => {
    const [linked, plain] = withPaletteLinks(
      [text("a", "#00AB8C"), text("b", "#123456")],
      [{ color: "#00ab8c", token: "var(--kit-k1-mint, #00ab8c)" }]
    );
    expect(linked?.textStyle?.color).toBe("var(--kit-k1-mint, #00ab8c)");
    expect(plain?.textStyle?.color).toBe("#123456");
  });
});
