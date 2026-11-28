/**
 * The ways a collection can be put in order (api/collections/[id].ts PATCH
 * `sort`). Applied once and stored as each item's position, so the order
 * holds everywhere the collection is shown: the Library, a board's Brand
 * panel, the brand guide.
 */

export const COLLECTION_SORTS = [
  { label: "Name, A to Z", value: "name" },
  { label: "Name, Z to A", value: "name-desc" },
  { label: "Oldest first", value: "oldest" },
  { label: "Newest first", value: "newest" },
] as const;

export type CollectionSort = (typeof COLLECTION_SORTS)[number]["value"];

export const isCollectionSort = (value: unknown): value is CollectionSort =>
  COLLECTION_SORTS.some((s) => s.value === value);

interface Sortable {
  createdAt: Date | string;
  id: string;
  title: string | null;
  url: string;
}

const FILE_NAME = /([^/?#]+?)(?:\.[a-z0-9]+)?(?:[?#].*)?$/i;

/** What an item is called: its title, else its file's name. */
export const nameOf = (item: Pick<Sortable, "title" | "url">): string =>
  item.title?.trim() ||
  decodeURIComponent(FILE_NAME.exec(item.url)?.[1] ?? item.url);

const byName = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

const timeOf = (item: Sortable) => new Date(item.createdAt).getTime();

/** The items' ids in the order asked for. */
export const sortedIds = (items: Sortable[], how: CollectionSort): string[] => {
  const sorted = [...items].sort((a, b) => {
    if (how === "name" || how === "name-desc") {
      const order = byName.compare(nameOf(a), nameOf(b));
      return how === "name" ? order : -order;
    }
    const order = timeOf(a) - timeOf(b);
    return how === "oldest" ? order : -order;
  });
  return sorted.map((item) => item.id);
};
