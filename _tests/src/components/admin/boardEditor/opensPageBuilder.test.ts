import { expect, it } from "vitest";
import { createConcept } from "../../../../../config/conceptDefaults.js";
import { BLANK_ITEM } from "../../../../../src/components/admin/boardEditor/placement";
import { opensPageBuilder } from "../../../../../src/components/admin/boardEditor/useFrameDesign";
import type { BoardItem } from "../../../../../src/types";

const frame = (config: BoardItem["config"]): BoardItem => ({
  ...BLANK_ITEM,
  config,
  height: 300,
  id: "f",
  kind: "frame",
  width: 500,
  x: 0,
  y: 0,
  z: 0,
});

it("reopens a frame in the page builder once it has been used there", () => {
  expect(opensPageBuilder(frame(null))).toBe(false);
  expect(opensPageBuilder(frame({ designed: true }))).toBe(false);
  // Opened in the page builder but nothing drawn yet.
  expect(opensPageBuilder(frame({ designed: true, pageBuilder: true }))).toBe(
    true
  );
  const pageDesign = {
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    version: 1,
    width: 1000,
  };
  expect(opensPageBuilder(frame({ pageDesign }))).toBe(true);
});
