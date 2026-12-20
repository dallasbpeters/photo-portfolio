import { HugeiconsIcon } from "@hugeicons/react";
import StarIcon from "@hugeicons-pro/core-stroke-standard/StarIcon";
import type { DragEvent, MouseEvent } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ASSET_STATUS_LABELS,
  type LibraryAsset,
} from "../../../config/assetLibrary";
import { useTagLabel } from "../../hooks/useTagLabel";
import { optimizedImageSrc } from "../OptimizedImage";

/** The tags, by name. Apart, as the names need the kits, which only an admin has. */
function TileTags({ tags }: { tags: string[] }) {
  const label = useTagLabel();
  return <span className="asset-tile__tags">{tags.map(label).join(", ")}</span>;
}

/** One asset in the library grid: opens on click, selects from its box. */
export function AssetTile({
  asset,
  isOpen,
  isSelected,
  onDragStart,
  onOpen,
  onToggle,
}: {
  asset: LibraryAsset;
  isOpen: boolean;
  isSelected: boolean;
  /** On the approval board: picked up to move to another status. */
  onDragStart?: (event: DragEvent) => void;
  onOpen: () => void;
  onToggle: (event: MouseEvent) => void;
}) {
  const className = [
    "asset-tile",
    isSelected ? "asset-tile--selected" : "",
    isOpen ? "asset-tile--open" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <li className={className}>
      <button
        className="asset-tile__open"
        draggable={onDragStart ? true : undefined}
        onClick={onOpen}
        onDragStart={onDragStart}
        type="button"
      >
        <span className="asset-tile__frame">
          {asset.kind === "video" ? (
            <video muted preload="metadata" src={asset.url} />
          ) : (
            <img
              alt=""
              decoding="async"
              height={asset.height ?? 300}
              loading="lazy"
              src={optimizedImageSrc(asset.url, 384, 75)}
              width={asset.width ?? 400}
            />
          )}
        </span>
        <span className="asset-tile__caption">
          <span className="asset-tile__name">{asset.title}</span>
          <span className="asset-tile__meta">
            <span className={`asset-status asset-status--${asset.status}`}>
              {ASSET_STATUS_LABELS[asset.status]}
            </span>
            {asset.rating ? (
              <span className="asset-tile__rating">
                <HugeiconsIcon icon={StarIcon} size={10} />
                {asset.rating}
              </span>
            ) : null}
            {asset.versions > 1 ? <span>v{asset.versions}</span> : null}
            {asset.openComments ? (
              <span className="asset-tile__comments">
                {asset.openComments} open
              </span>
            ) : null}
            {asset.tags.length > 0 ? <TileTags tags={asset.tags} /> : null}
          </span>
        </span>
      </button>
      <span className="asset-tile__check">
        <Checkbox
          aria-label={`Select ${asset.title}`}
          checked={isSelected}
          onChange={() => undefined}
          onClick={onToggle}
        />
      </span>
    </li>
  );
}
