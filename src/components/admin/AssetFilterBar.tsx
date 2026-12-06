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
import { brandTag, isBrandTag } from "../../../config/brandTags";
import { useBrandKits } from "../../hooks/useBrandKits";
import { useTagLabel } from "../../hooks/useTagLabel";
import type { Collection } from "../../types";
import { OptionSelect } from "../ui/option-select";

const SOURCE_LABELS: Record<AssetSource, string> = {
  all: "Everywhere",
  collection: "In a collection",
  photo: "In the portfolio",
  unpublished: "Hidden from the site",
};

const toggled = (list: AssetStatus[], status: AssetStatus): AssetStatus[] =>
  list.includes(status) ? list.filter((s) => s !== status) : [...list, status];

/** Search and filters on the left, the count on the right. */
const ratingLabel = (n: number) => {
  if (n === 0) {
    return "Any rating";
  }
  return n === 5 ? "5 stars" : `${n}+ stars`;
};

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
  const { kits } = useBrandKits();
  const label = useTagLabel();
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
        <OptionSelect
          aria-label="Filter by tag"
          onValueChange={(next) => onChange({ tags: [...filters.tags, next] })}
          options={tags
            .filter(([tag]) => !(filters.tags.includes(tag) || isBrandTag(tag)))
            .map(([tag, n]) => ({ label: `${tag} (${n})`, value: tag }))}
          placeholder="Any tag"
          value=""
          width="fit"
        />
        {kits.length > 0 ? (
          <OptionSelect
            aria-label="Filter by brand"
            onValueChange={(next) =>
              onChange({ tags: [...filters.tags, next] })
            }
            options={kits
              .filter((kit) => !filters.tags.includes(brandTag(kit.id)))
              .map((kit) => ({
                label: `${kit.name} (${tags.find(([t]) => t === brandTag(kit.id))?.[1] ?? 0})`,
                value: brandTag(kit.id),
              }))}
            placeholder="Any brand"
            value=""
            width="fit"
          />
        ) : null}
        <OptionSelect
          aria-label="Filter by where it's used"
          onValueChange={(next) => onChange({ source: next as AssetSource })}
          options={Object.entries(SOURCE_LABELS).map(([value, name]) => ({
            label: name,
            value,
          }))}
          value={filters.source}
          width="fit"
        />
        {collections.length > 0 ? (
          <OptionSelect
            aria-label="Filter by collection"
            onValueChange={(next) => onChange({ collection: next })}
            options={[
              { label: "Any collection", value: "all" },
              ...collections.map((collection) => ({
                label: collection.name,
                value: collection.id,
              })),
            ]}
            value={filters.collection}
            width="fit"
          />
        ) : null}
        <OptionSelect
          aria-label="Minimum rating"
          onValueChange={(next) => onChange({ minRating: Number(next) })}
          options={[0, 1, 2, 3, 4, 5].map((n) => ({
            label: ratingLabel(n),
            value: String(n),
          }))}
          value={String(filters.minRating)}
          width="fit"
        />
        <OptionSelect
          aria-label="Sort"
          onValueChange={(next) => onChange({ sort: next as AssetSort })}
          options={ASSET_SORTS.map((sort) => ({
            label: ASSET_SORT_LABELS[sort],
            value: sort,
          }))}
          value={filters.sort}
          width="fit"
        />
        <span className="asset-library__count">
          {shown} of {total}
        </span>
      </div>

      {filters.tags.length > 0 ? (
        <div className="asset-library__active">
          {filters.tags.map((tag) => (
            <button
              aria-label={`Stop filtering by ${label(tag)}`}
              className="admin-chip admin-chip--plain asset-library__chip"
              key={tag}
              onClick={() =>
                onChange({ tags: filters.tags.filter((t) => t !== tag) })
              }
              type="button"
            >
              {label(tag)}
              <HugeiconsIcon icon={Cancel01Icon} size={10} />
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
