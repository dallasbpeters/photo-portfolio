import { HugeiconsIcon } from "@hugeicons/react";
import Cancel01Icon from "@hugeicons-pro/core-stroke-standard/Cancel01Icon";
import {
  ASSET_SORT_LABELS,
  ASSET_SORTS,
  ASSET_STATUS_LABELS,
  ASSET_STATUSES,
  type AssetFilters,
  type AssetSort,
  type AssetSource,
  type AssetStatus,
} from "../../../config/assetLibrary";
import type { Collection } from "../../types";

const SOURCE_LABELS: Record<AssetSource, string> = {
  all: "Everywhere",
  collection: "In a collection",
  photo: "In the portfolio",
  unpublished: "Hidden from the site",
};

const toggled = (list: AssetStatus[], status: AssetStatus): AssetStatus[] =>
  list.includes(status) ? list.filter((s) => s !== status) : [...list, status];

/** Search and filters on the left, the count on the right. */
export function AssetFilterBar({
  collections,
  filters,
  onChange,
  onQuery,
  query,
  shown,
  tags,
  total,
}: {
  collections: Collection[];
  filters: AssetFilters;
  onChange: (next: Partial<AssetFilters>) => void;
  onQuery: (q: string) => void;
  query: string;
  shown: number;
  tags: [tag: string, count: number][];
  total: number;
}) {
  return (
    <>
      <div className="asset-library__filters">
        <input
          aria-label="Search the library"
          className="admin-field asset-library__search"
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Search names, tags, notes, colors"
          type="search"
          value={query}
        />
        <div className="asset-library__statuses">
          {ASSET_STATUSES.map((status) => (
            <button
              aria-pressed={filters.statuses.includes(status)}
              className={`asset-library__toggle asset-status asset-status--${status}`}
              key={status}
              onClick={() =>
                onChange({ statuses: toggled(filters.statuses, status) })
              }
              type="button"
            >
              {ASSET_STATUS_LABELS[status]}
            </button>
          ))}
        </div>
        <select
          aria-label="Filter by tag"
          className="admin-field asset-library__select"
          onChange={(e) =>
            e.target.value &&
            onChange({ tags: [...filters.tags, e.target.value] })
          }
          value=""
        >
          <option value="">Any tag</option>
          {tags
            .filter(([tag]) => !filters.tags.includes(tag))
            .map(([tag, n]) => (
              <option key={tag} value={tag}>
                {tag} ({n})
              </option>
            ))}
        </select>
        <select
          aria-label="Filter by where it's used"
          className="admin-field asset-library__select"
          onChange={(e) => onChange({ source: e.target.value as AssetSource })}
          value={filters.source}
        >
          {Object.entries(SOURCE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {collections.length > 0 ? (
          <select
            aria-label="Filter by collection"
            className="admin-field asset-library__select"
            onChange={(e) => onChange({ collection: e.target.value })}
            value={filters.collection}
          >
            <option value="all">Any collection</option>
            {collections.map((collection) => (
              <option key={collection.id} value={collection.id}>
                {collection.name}
              </option>
            ))}
          </select>
        ) : null}
        <select
          aria-label="Minimum rating"
          className="admin-field asset-library__select"
          onChange={(e) => onChange({ minRating: Number(e.target.value) })}
          value={filters.minRating}
        >
          <option value={0}>Any rating</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n === 5 ? "5 stars" : `${n}+ stars`}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort"
          className="admin-field asset-library__select"
          onChange={(e) => onChange({ sort: e.target.value as AssetSort })}
          value={filters.sort}
        >
          {ASSET_SORTS.map((sort) => (
            <option key={sort} value={sort}>
              {ASSET_SORT_LABELS[sort]}
            </option>
          ))}
        </select>
        <span className="asset-library__count">
          {shown} of {total}
        </span>
      </div>

      {filters.tags.length > 0 ? (
        <div className="asset-library__active">
          {filters.tags.map((tag) => (
            <button
              aria-label={`Stop filtering by ${tag}`}
              className="admin-chip admin-chip--plain asset-library__chip"
              key={tag}
              onClick={() =>
                onChange({ tags: filters.tags.filter((t) => t !== tag) })
              }
              type="button"
            >
              {tag}
              <HugeiconsIcon icon={Cancel01Icon} size={10} />
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
