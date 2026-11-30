import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ASSET_STATUS_LABELS,
  ASSET_STATUSES,
  type AssetChange,
  type AssetStatus,
} from "../../../config/assetLibrary";
import { parseTagInput } from "../../../config/frameInventory";
import type { Collection } from "../../types";

/** What can be done to everything selected, pinned to the bottom of the view. */
export function AssetBulkBar({
  collections,
  count,
  knownTags,
  onAddToCollection,
  onChange,
  onClear,
}: {
  collections: Collection[];
  count: number;
  knownTags: string[];
  onAddToCollection: (id: string) => void;
  onChange: (change: AssetChange) => void;
  onClear: () => void;
}) {
  const [tagText, setTagText] = useState("");
  const addTags = () => {
    const tags = parseTagInput(tagText);
    setTagText("");
    if (tags.length > 0) {
      onChange({ addTags: tags });
    }
  };
  return (
    <div aria-label="Selected assets" className="asset-bulk" role="toolbar">
      <span className="asset-bulk__count">{count} selected</span>
      <select
        aria-label="Set status"
        className="admin-field asset-library__select"
        onChange={(e) =>
          e.target.value && onChange({ status: e.target.value as AssetStatus })
        }
        value=""
      >
        <option value="">Set status</option>
        {ASSET_STATUSES.map((status) => (
          <option key={status} value={status}>
            {ASSET_STATUS_LABELS[status]}
          </option>
        ))}
      </select>
      <select
        aria-label="Set rating"
        className="admin-field asset-library__select"
        onChange={(e) =>
          e.target.value !== "" && onChange({ rating: Number(e.target.value) })
        }
        value=""
      >
        <option value="">Set rating</option>
        {[5, 4, 3, 2, 1].map((n) => (
          <option key={n} value={n}>
            {n} {n === 1 ? "star" : "stars"}
          </option>
        ))}
        <option value={0}>No rating</option>
      </select>
      <input
        aria-label="Add tags to selected"
        className="admin-field asset-bulk__tags"
        list="asset-library-bulk-tags"
        onChange={(e) => setTagText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            addTags();
          }
        }}
        placeholder="Add tags"
        value={tagText}
      />
      <datalist id="asset-library-bulk-tags">
        {knownTags.map((tag) => (
          <option key={tag} value={tag} />
        ))}
      </datalist>
      <select
        aria-label="Remove a tag"
        className="admin-field asset-library__select"
        onChange={(e) =>
          e.target.value && onChange({ removeTags: [e.target.value] })
        }
        value=""
      >
        <option value="">Remove tag</option>
        {knownTags.map((tag) => (
          <option key={tag} value={tag}>
            {tag}
          </option>
        ))}
      </select>
      {collections.length > 0 ? (
        <select
          aria-label="Add to collection"
          className="admin-field asset-library__select"
          onChange={(e) => e.target.value && onAddToCollection(e.target.value)}
          value=""
        >
          <option value="">Add to collection</option>
          {collections.map((collection) => (
            <option key={collection.id} value={collection.id}>
              {collection.name}
            </option>
          ))}
        </select>
      ) : null}
      <Button onClick={onClear} size="sm" variant="ghost">
        Clear
      </Button>
    </div>
  );
}
