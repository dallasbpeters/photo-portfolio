import { describe, expect, it } from "vitest";
import { componentSource } from "../../config/componentSource.js";
import { createConceptElement } from "../../config/conceptDefaults.js";
import {
  cleanProgressCount,
  progressAria,
  progressPercent,
  progressValueText,
} from "../../config/conceptProgress.js";
import {
  cleanConcept,
  type ReviewConceptElement,
} from "../../config/reviewConcept.js";

const bar = (extra: Record<string, unknown>) =>
  cleanConcept({
    elements: [{ ...createConceptElement("progress"), ...extra }],
  }).elements[0] as ReviewConceptElement;

describe("progress counts", () => {
  it("clamps the count: total at least 1, current within it", () => {
    expect(cleanProgressCount({ current: 9, total: 0 })).toEqual({
      current: 1,
      total: 1,
    });
    expect(cleanProgressCount({ current: -3, total: 6.4 })).toEqual({
      current: 0,
      total: 6,
    });
    expect(cleanProgressCount("3/5")).toBeUndefined();
  });

  it("fills by current ÷ total and says the count", () => {
    const el = bar({
      progressCount: { current: 4, format: "of", total: 6, unit: "findings" },
    });
    expect(progressPercent(el)).toBeCloseTo(66.67, 1);
    expect(progressValueText(el)).toBe("4 of 6 findings");
    expect(progressAria(el)).toEqual({
      max: 6,
      now: 4,
      text: "4 of 6 findings",
    });
    expect(
      progressValueText(bar({ progressCount: { current: 1, total: 1 } }))
    ).toBe("1 / 1");
  });

  it("keeps a bar without a count as a percent", () => {
    const el = bar({ progress: 60 });
    expect(el.progressCount).toBeUndefined();
    expect(progressValueText(el)).toBe("60%");
    expect(progressAria(el)).toEqual({ max: 100, now: 60, text: "60%" });
  });

  it("writes the count into the component's markup", () => {
    const { tsx: jsx } = componentSource(
      bar({
        progressCount: { current: 3, format: "of", total: 5 },
        text: "Read",
      }),
      "Count"
    );
    expect(jsx).toContain("aria-valuemax={5}");
    expect(jsx).toContain("aria-valuenow={3}");
    expect(jsx).toContain('aria-valuetext="3 of 5"');
    expect(jsx).toContain('inlineSize: "60%"');
    expect(jsx).toContain("3 of 5");
  });
});
