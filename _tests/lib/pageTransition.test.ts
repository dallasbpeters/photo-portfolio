import { describe, expect, it } from "vitest";
import { PAGE_TRANSITION, transitionTypesFor } from "../../lib/pageTransition";

describe("transitionTypesFor", () => {
  it("animates a move to another page", () => {
    expect(transitionTypesFor("/admin/boards", "/admin/library")).toEqual([
      PAGE_TRANSITION,
    ]);
  });

  it("leaves a search or filter on the same page still", () => {
    expect(
      transitionTypesFor("/admin/library", "/admin/library?q=sky")
    ).toEqual([]);
    expect(transitionTypesFor("/shared", "?kit=3")).toEqual([]);
    expect(transitionTypesFor("/review/a", "/review/a#pin-2")).toEqual([]);
  });
});

describe("transitionTypesFor, with addresses written other ways", () => {
  it("treats a trailing slash or a relative address as the same page", () => {
    expect(transitionTypesFor("/admin/library", "/admin/library/")).toEqual([]);
    expect(transitionTypesFor("/admin/library", "library?q=sky")).toEqual([]);
    expect(transitionTypesFor("/admin/library", "boards")).toEqual([
      PAGE_TRANSITION,
    ]);
  });
});
