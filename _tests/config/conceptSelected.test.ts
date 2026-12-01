import { describe, expect, it } from "vitest";
import { componentSource } from "../../config/componentSource.js";
import { createConceptElement } from "../../config/conceptDefaults.js";
import {
  cleanConcept,
  type ReviewConceptElement,
} from "../../config/reviewConcept.js";

const group = (extra: Record<string, unknown>) =>
  cleanConcept({
    elements: [{ ...createConceptElement("buttonGroup"), ...extra }],
  }).elements[0] as ReviewConceptElement;

describe("button group selected state", () => {
  it("keeps the selected look and segment through cleaning", () => {
    const el = group({
      selected: { background: "#ffffff", fontWeight: 600, look: "inset" },
      selectedIndex: 1,
    });
    expect(el.selected).toEqual({
      background: "#ffffff",
      fontWeight: 600,
      look: "inset",
    });
    expect(el.selectedIndex).toBe(1);
  });

  it("drops a bad look, index or color, and selection on other kinds", () => {
    const el = group({
      selected: { background: "nope", look: "glow" },
      selectedIndex: -2,
    });
    expect(el.selected).toEqual({ look: "fill" });
    expect(el.selectedIndex).toBeUndefined();
    const button = cleanConcept({
      elements: [
        { ...createConceptElement("button"), selected: { look: "fill" } },
      ],
    }).elements[0] as ReviewConceptElement;
    expect(button.selected).toBeUndefined();
  });

  it("puts the selected look in the group's custom properties and CSS", () => {
    const { css } = componentSource(
      group({
        selected: { background: "#ffffff", color: "#111111", look: "inset" },
        selectedIndex: 1,
      }),
      "Tabs"
    );
    expect(css).toContain("--buttonGroup-tabs-selected-background: #ffffff;");
    expect(css).toContain("--buttonGroup-tabs-selected-color: #111111;");
    expect(css).toContain('button[aria-pressed="true"]');
    expect(css).toContain(":nth-child(2) button");
    expect(css).not.toContain("&");
  });

  it("adds nothing for a group that isn't selectable", () => {
    const { css } = componentSource(group({}), "Actions");
    expect(css).not.toContain("selected");
  });
});
