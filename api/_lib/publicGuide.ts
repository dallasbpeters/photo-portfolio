import { kitForSlug } from "../../config/kitSlug.js";
import { type BrandKitDto, loadKits } from "./brandKitStore.js";
import type { getSql } from "./db.js";

/**
 * A brand guide anyone can read, at /brand/<slug>, for kits switched to a
 * public guide (doc.publicGuide, off by default).
 *
 * Only what the guide shows goes out. The kit's references (dated notes,
 * decisions and call notes) and its website scans stay admin-only, and so do
 * comments, which live in their own table and are never sent here. The
 * parent's id is dropped too: a public reader has nothing to do with it.
 */

type Sql = ReturnType<typeof getSql>;

export const publicGuideKit = async (
  sql: Sql,
  param: string
): Promise<BrandKitDto | null> => {
  const kit = kitForSlug(await loadKits(sql), param);
  if (!kit?.doc.publicGuide) {
    return null;
  }
  const shown = { ...kit.resolvedDoc, references: [], scans: [] };
  return {
    ...kit,
    doc: shown,
    inherited: [],
    parentId: null,
    resolvedDoc: shown,
  };
};
