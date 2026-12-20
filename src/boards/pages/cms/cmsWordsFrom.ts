import type { PageCms } from "../../../../config/cmsBinding.js";
import type { CmsCollection } from "../../../../config/cmsModel.js";
import type { CmsWordsFrom } from "../../../components/admin/elementExtras";

const LINK_PART = /^(.+)\.(text|title)$/;

/** A field's name as the CMS group lists it: "Link · text" for a link's words. */
const fieldName = (
  collections: readonly CmsCollection[],
  id: string
): string => {
  if (id === "title") {
    return "Title";
  }
  const part = LINK_PART.exec(id);
  const fieldId = part?.[1] ?? id;
  const name =
    collections.flatMap((c) => c.fields).find((f) => f.id === fieldId)?.name ??
    fieldId;
  return part ? `${name} · ${part[2]}` : name;
};

/**
 * Which words of each layer the page's CMS connections fill (its props,
 * or an older single binding to words), by field name.
 */
export const cmsWordsFrom =
  (cms: PageCms | undefined, collections: readonly CmsCollection[]) =>
  (elementId: string): CmsWordsFrom | null => {
    const props = cms?.props?.[elementId];
    const binding = cms?.bindings[elementId];
    const out: CmsWordsFrom = {};
    for (const part of ["text", "title", "body", "expand"] as const) {
      const field =
        props?.[part] ??
        (part === "text" && binding?.to === "text" ? binding.field : undefined);
      if (field) {
        out[part] = fieldName(collections, field);
      }
    }
    return Object.keys(out).length ? out : null;
  };
