import type { CmsContent, CmsList } from "./cmsBinding.js";
import { type CmsItem, fieldValue, referencedIds } from "./cmsModel.js";

/** The items a list shows, in its order. */
export const listItems = (
  list: CmsList,
  content: CmsContent,
  /** The item the list sits in: what `from` reads. */
  around: CmsItem | null = null
): CmsItem[] => {
  // Only what the item around it names, when it reads a field of that item.
  const named = list.from
    ? referencedIds(around ? fieldValue(around, list.from) : null)
    : null;
  const shown = content.items.filter(
    (item) =>
      item.collectionId === list.collectionId &&
      item.status === "published" &&
      (!named || named.includes(item.id)) &&
      (!list.onlyWhere || fieldValue(item, list.onlyWhere) === true)
  );
  const { sort } = list;
  if (named && !sort) {
    // In the order the field names them.
    const skip = list.offset ?? 0;
    return [...shown]
      .sort((a, b) => named.indexOf(a.id) - named.indexOf(b.id))
      .slice(skip, skip + list.limit);
  }
  const ordered = sort
    ? [...shown].sort((a, b) => {
        const x = fieldValue(a, sort.field);
        const y = fieldValue(b, sort.field);
        const cmp =
          typeof x === "number" && typeof y === "number"
            ? x - y
            : String(x ?? "").localeCompare(String(y ?? ""));
        return sort.direction === "desc" ? -cmp : cmp;
      })
    : [...shown].sort((a, b) => a.sortOrder - b.sortOrder);
  const skip = list.offset ?? 0;
  return ordered.slice(skip, skip + list.limit);
};
