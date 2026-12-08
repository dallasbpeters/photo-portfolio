import { describe, expect, it } from "vitest";
import { safeNext } from "../../../../../apps/unruly/src/lib/safeNext";

describe("safeNext", () => {
  it("keeps a page on this site", () => {
    expect(safeNext("/oauth/authorize?client_id=a")).toBe(
      "/oauth/authorize?client_id=a"
    );
  });

  it("sends anything else to the Wire", () => {
    expect(safeNext(undefined)).toBe("/wire");
    expect(safeNext("https://evil.example")).toBe("/wire");
    expect(safeNext("//evil.example")).toBe("/wire");
    expect(safeNext("/\\evil.example")).toBe("/wire");
  });
});
