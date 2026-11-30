import { HugeiconsIcon } from "@hugeicons/react";
import StarIcon from "@hugeicons-pro/core-stroke-standard/StarIcon";
import type { MouseEvent } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ASSET_STATUS_LABELS,
  type LibraryAsset,
} from "../../../config/assetLibrary";
import { optimizedImageSrc } from "../OptimizedImage";

/** One asset in the library grid: opens on click, selects from its box. */
export function AssetTile({
  asset,
  isOpen,
  isSelected,
  onOpen,
  onToggle,
}: {
  asset: LibraryAsset;
  isOpen: boolean;
  isSelected: boolean;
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
      <button className="asset-tile__open" onClick={onOpen} type="button">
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
            {asset.tags.length > 0 ? (
              <span className="asset-tile__tags">{asset.tags.join(", ")}</span>
            ) : null}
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
