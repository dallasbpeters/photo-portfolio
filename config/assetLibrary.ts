import {
  cleanTags,
  FRAME_STATUS_LABELS,
  FRAME_STATUSES,
  type FrameStatus,
} from "./frameInventory.js";

/**
 * The asset library: every file in the studio, wherever it lives, with what
 * has been decided about it.
 *
 * A file can be a portfolio photo, an item in several collections, or both.
 * Its URL is what makes those one asset. Status, tags, rating and notes are
 * stored once per URL (db/patches/060_asset_library.sql) and use the same
 * status words as frames, so a frame, a photo and a gallery item that are
 * "In review" mean the same thing.
 *
 * Shared by the server (api/_lib/assetLibrary.ts), which merges the rows, and
 * the admin's Library screen, which filters them in the browser so search
 * answers on every keystroke.
 */

export const ASSET_STATUSES = FRAME_STATUSES;
export type AssetStatus = FrameStatus;
export const ASSET_STATUS_LABELS = FRAME_STATUS_LABELS;

/** The most assets one bulk change or one version swap may touch. */
export const MAX_BULK = 2000;
export const MAX_NOTES = 2000;
export const MAX_VIEW_NAME = 60;

/** Where one copy of an asset lives. */
export interface AssetPlace {
  /** The photo's id, or the collection's id. */
  id: string;
  /** The collection item's id; absent for a photo. */
  itemId?: string;
  kind: "photo" | "collection";
  /** The category for a photo, the collection's name for an item. */
  label: string;
  /** Photos only: whether the site shows it. */
  published?: boolean;
}

export interface LibraryAsset {
  alt: string | null;
  colors: string[];
  createdAt: string;
  description: string | null;
  height: number | null;
  kind: "image" | "video";
  lqip: string | null;
  notes: string | null;
  /** Comment threads still open on it (api/_lib/assetComments.ts). */
  openComments?: number;
  places: AssetPlace[];
  rating: number | null;
  status: AssetStatus;
  tags: string[];
  title: string;
  /** When status, tags, rating or notes last changed; null when never. */
  updatedAt: string | null;
  url: string;
  /** How many files the asset has been, counting the current one. */
  versions: number;
  width: number | null;
}

export interface AssetVersion {
  createdAt: string;
  height: number | null;
  id: string;
  note: string | null;
  url: string;
  width: number | null;
}

export const ASSET_SORTS = [
  "newest",
  "oldest",
  "updated",
  "rating",
  "title",
] as const;
export type AssetSort = (typeof ASSET_SORTS)[number];

export const ASSET_SORT_LABELS: Record<AssetSort, string> = {
  newest: "Newest",
  oldest: "Oldest",
  rating: "Highest rated",
  title: "Name",
  updated: "Recently changed",
};

export type AssetSource = "all" | "photo" | "collection" | "unpublished";

/** What a library view is: everything the filter bar can set. */
export interface AssetFilters {
  /** A collection's id, or "all". */
  collection: string;
  /** 0 for any rating. */
  minRating: number;
  q: string;
  sort: AssetSort;
  source: AssetSource;
  /** Empty for any status. */
  statuses: AssetStatus[];
  /** Every one of these must be on the asset. */
  tags: string[];
}

export const EMPTY_FILTERS: AssetFilters = {
  collection: "all",
  minRating: 0,
  q: "",
  sort: "newest",
  source: "all",
  statuses: [],
  tags: [],
};

export interface SavedView {
  filters: AssetFilters;
  id: string;
  name: string;
}

/** A change to many assets at once. Absent keys are left alone. */
export interface AssetChange {
  addTags?: string[];
  notes?: string | null;
  /** 0 clears the rating. */
  rating?: number;
  removeTags?: string[];
  status?: AssetStatus;
}

const WHITESPACE = /\s+/;
const BLOB_SUFFIX = /-[A-Za-z0-9]{20,}(?=\.)/;

const SOURCES: readonly AssetSource[] = [
  "all",
  "photo",
  "collection",
  "unpublished",
];

export const isAssetStatus = (value: unknown): value is AssetStatus =>
  typeof value === "string" &&
  (ASSET_STATUSES as readonly string[]).includes(value);

const clampRating = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.min(5, Math.round(value)))
    : 0;

/**
 * Filters as stored in a saved view or a link, made safe: anything unknown is
 * dropped, so an old or hand-edited view opens as the closest valid one.
 */
export const cleanFilters = (raw: unknown): AssetFilters => {
  const given = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  return {
    collection:
      typeof given.collection === "string" && given.collection
        ? given.collection.slice(0, 64)
        : "all",
    minRating: clampRating(given.minRating),
    q: typeof given.q === "string" ? given.q.slice(0, 200) : "",
    sort: (ASSET_SORTS as readonly string[]).includes(given.sort as string)
      ? (given.sort as AssetSort)
      : "newest",
    source: SOURCES.includes(given.source as AssetSource)
      ? (given.source as AssetSource)
      : "all",
    statuses: Array.isArray(given.statuses)
      ? [...new Set(given.statuses.filter(isAssetStatus))]
      : [],
    tags: cleanTags(given.tags),
  };
};

/** Whether any filter is set, sort aside. */
export const isFiltered = (filters: AssetFilters): boolean =>
  filters.q.trim() !== "" ||
  filters.statuses.length > 0 ||
  filters.tags.length > 0 ||
  filters.source !== "all" ||
  filters.collection !== "all" ||
  filters.minRating > 0;

/** The words a search looks through. */
const haystack = (asset: LibraryAsset): string =>
  [
    asset.title,
    asset.alt ?? "",
    asset.description ?? "",
    asset.notes ?? "",
    asset.tags.join(" "),
    asset.places.map((place) => place.label).join(" "),
    asset.colors.join(" "),
    asset.url.split("/").pop() ?? "",
  ]
    .join(" ")
    .toLowerCase();

/**
 * Whether an asset matches a search. Every word must appear somewhere, in any
 * order, so "warm portrait" finds a picture tagged portrait described as warm.
 */
export const matchesSearch = (asset: LibraryAsset, q: string): boolean => {
  const words = q.trim().toLowerCase().split(WHITESPACE).filter(Boolean);
  if (words.length === 0) {
    return true;
  }
  const text = haystack(asset);
  return words.every((word) => text.includes(word));
};

const matchesSource = (asset: LibraryAsset, source: AssetSource): boolean => {
  switch (source) {
    case "photo":
      return asset.places.some((place) => place.kind === "photo");
    case "collection":
      return asset.places.some((place) => place.kind === "collection");
    case "unpublished":
      return asset.places.some(
        (place) => place.kind === "photo" && place.published === false
      );
    default:
      return true;
  }
};

export const matchesFilters = (
  asset: LibraryAsset,
  filters: AssetFilters
): boolean =>
  (filters.statuses.length === 0 || filters.statuses.includes(asset.status)) &&
  filters.tags.every((tag) => asset.tags.includes(tag)) &&
  (asset.rating ?? 0) >= filters.minRating &&
  matchesSource(asset, filters.source) &&
  (filters.collection === "all" ||
    asset.places.some(
      (place) => place.kind === "collection" && place.id === filters.collection
    )) &&
  matchesSearch(asset, filters.q);

const time = (iso: string | null): number => (iso ? Date.parse(iso) : 0);

const COMPARE: Record<AssetSort, (a: LibraryAsset, b: LibraryAsset) => number> =
  {
    newest: (a, b) => time(b.createdAt) - time(a.createdAt),
    oldest: (a, b) => time(a.createdAt) - time(b.createdAt),
    rating: (a, b) =>
      (b.rating ?? 0) - (a.rating ?? 0) ||
      time(b.createdAt) - time(a.createdAt),
    title: (a, b) =>
      a.title.localeCompare(b.title, undefined, { numeric: true }),
    updated: (a, b) =>
      time(b.updatedAt ?? b.createdAt) - time(a.updatedAt ?? a.createdAt),
  };

/** The assets a view shows, in its order. */
export const applyFilters = (
  assets: readonly LibraryAsset[],
  filters: AssetFilters
): LibraryAsset[] =>
  assets
    .filter((asset) => matchesFilters(asset, filters))
    .sort(COMPARE[filters.sort]);

/** Every tag in use, most used first, for the tag filter. */
export const tagCounts = (
  assets: readonly LibraryAsset[]
): [tag: string, count: number][] => {
  const counts = new Map<string, number>();
  for (const asset of assets) {
    for (const tag of asset.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};

/** A change made safe: tags cleaned, rating clamped, notes capped. */
export const cleanChange = (raw: unknown): AssetChange => {
  const given = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const change: AssetChange = {};
  if (isAssetStatus(given.status)) {
    change.status = given.status;
  }
  const add = cleanTags(given.addTags);
  if (add.length > 0) {
    change.addTags = add;
  }
  const remove = cleanTags(given.removeTags);
  if (remove.length > 0) {
    change.removeTags = remove;
  }
  if (given.rating !== undefined) {
    change.rating = clampRating(given.rating);
  }
  if (given.notes === null) {
    change.notes = null;
  } else if (typeof given.notes === "string") {
    change.notes = given.notes.trim().slice(0, MAX_NOTES) || null;
  }
  return change;
};

export const isEmptyChange = (change: AssetChange): boolean =>
  Object.keys(change).length === 0;

/** The asset after a change, as the server will store it. */
export const applyChange = (
  asset: LibraryAsset,
  change: AssetChange
): LibraryAsset => {
  const removed = new Set(change.removeTags ?? []);
  const tags = [...new Set([...asset.tags, ...(change.addTags ?? [])])]
    .filter((tag) => !removed.has(tag))
    .sort();
  return {
    ...asset,
    notes: change.notes === undefined ? asset.notes : change.notes,
    rating: change.rating === undefined ? asset.rating : change.rating || null,
    status: change.status ?? asset.status,
    tags,
    updatedAt: new Date().toISOString(),
  };
};

/** One row per place a file lives, as the server reads them. */
export interface PlaceRow {
  alt: string | null;
  colors: string[] | null;
  created_at: Date | string;
  description: string | null;
  height: number | null;
  id: string;
  item_id: string | null;
  kind: string | null;
  label: string | null;
  lqip: string | null;
  place: "photo" | "collection";
  published: boolean | null;
  title: string | null;
  url: string;
  width: number | null;
}

export interface MetaRow {
  notes: string | null;
  rating: number | null;
  status: string;
  tags: string[] | null;
  updated_at: Date | string;
  url: string;
  versions: number | string;
}

const toIso = (value: Date | string): string => new Date(value).toISOString();

const decoded = (text: string): string => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

const fileName = (url: string): string => {
  const last = decoded(url.split("?")[0]?.split("/").pop() ?? "");
  return last.replace(BLOB_SUFFIX, "") || "Untitled";
};

const placeOf = (row: PlaceRow): AssetPlace =>
  row.place === "photo"
    ? {
        id: row.id,
        kind: "photo",
        label: row.label ?? "Portfolio",
        published: row.published ?? true,
      }
    : {
        id: row.id,
        itemId: row.item_id ?? undefined,
        kind: "collection",
        label: row.label ?? "Collection",
      };

const assetOf = (row: PlaceRow, meta: MetaRow | undefined): LibraryAsset => ({
  alt: row.alt,
  colors: row.colors ?? [],
  createdAt: toIso(row.created_at),
  description: row.description,
  height: row.height,
  kind: row.kind === "video" ? "video" : "image",
  lqip: row.lqip,
  notes: meta?.notes ?? null,
  places: [placeOf(row)],
  rating: meta?.rating ?? null,
  status: isAssetStatus(meta?.status) ? meta.status : "draft",
  tags: [...(meta?.tags ?? [])].sort(),
  title: row.title?.trim() || fileName(row.url),
  updatedAt: meta ? toIso(meta.updated_at) : null,
  url: row.url,
  versions: Math.max(1, Number(meta?.versions ?? 0)),
  width: row.width,
});

/** A second copy of an asset fills in what the first one lacked. */
const addCopy = (asset: LibraryAsset, row: PlaceRow): void => {
  asset.places.push(placeOf(row));
  asset.alt ??= row.alt;
  asset.description ??= row.description;
  asset.lqip ??= row.lqip;
  asset.width ??= row.width;
  asset.height ??= row.height;
  if (asset.colors.length === 0 && row.colors) {
    asset.colors = row.colors;
  }
  const created = toIso(row.created_at);
  if (time(created) < time(asset.createdAt)) {
    asset.createdAt = created;
  }
};

/**
 * Rows from every place a file lives, merged into one asset per URL.
 *
 * A photo's details win over a collection item's: the portfolio is where a
 * title and alt text are written with care. The earliest date wins, since an
 * asset is as old as its first copy.
 */
export const mergeAssets = (
  places: readonly PlaceRow[],
  metas: readonly MetaRow[]
): LibraryAsset[] => {
  const metaByUrl = new Map(metas.map((meta) => [meta.url, meta]));
  const byUrl = new Map<string, LibraryAsset>();
  const ordered = [...places].sort(
    (a, b) => Number(a.place !== "photo") - Number(b.place !== "photo")
  );
  for (const row of ordered) {
    const found = byUrl.get(row.url);
    if (found) {
      addCopy(found, row);
    } else {
      byUrl.set(row.url, assetOf(row, metaByUrl.get(row.url)));
    }
  }
  return [...byUrl.values()];
};

/**
 * Filters as a link's query string, so a filtered library is an address you
 * can keep or send. Defaults are left out to keep the link short.
 */
export const filtersToParams = (filters: AssetFilters): URLSearchParams => {
  const params = new URLSearchParams();
  if (filters.q.trim()) {
    params.set("q", filters.q.trim());
  }
  if (filters.statuses.length > 0) {
    params.set("status", filters.statuses.join(","));
  }
  if (filters.tags.length > 0) {
    params.set("tag", filters.tags.join(","));
  }
  if (filters.source !== "all") {
    params.set("source", filters.source);
  }
  if (filters.collection !== "all") {
    params.set("collection", filters.collection);
  }
  if (filters.minRating > 0) {
    params.set("rating", String(filters.minRating));
  }
  if (filters.sort !== "newest") {
    params.set("sort", filters.sort);
  }
  return params;
};

export const filtersFromParams = (params: URLSearchParams): AssetFilters => {
  const list = (key: string) =>
    (params.get(key) ?? "").split(",").filter(Boolean);
  return cleanFilters({
    collection: params.get("collection") ?? undefined,
    minRating: Number(params.get("rating") ?? 0),
    q: params.get("q") ?? "",
    sort: params.get("sort") ?? undefined,
    source: params.get("source") ?? undefined,
    statuses: list("status"),
    tags: list("tag"),
  });
};

/** Whether two sets of filters show the same assets in the same order. */
export const sameFilters = (a: AssetFilters, b: AssetFilters): boolean =>
  filtersToParams(a).toString() === filtersToParams(b).toString();
