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
import { OptionSelect } from "../ui/option-select";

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
      <OptionSelect
        aria-label="Set status"
        onValueChange={(next) => onChange({ status: next as AssetStatus })}
        options={ASSET_STATUSES.map((status) => ({
          label: ASSET_STATUS_LABELS[status],
          value: status,
        }))}
        placeholder="Set status"
        value=""
        width="fit"
      />
      <OptionSelect
        aria-label="Set rating"
        onValueChange={(next) => onChange({ rating: Number(next) })}
        options={[5, 4, 3, 2, 1, 0].map((n) => ({
          label: n === 0 ? "No rating" : `${n} ${n === 1 ? "star" : "stars"}`,
          value: String(n),
        }))}
        placeholder="Set rating"
        value=""
        width="fit"
      />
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
      <OptionSelect
        aria-label="Remove a tag"
        onValueChange={(next) => onChange({ removeTags: [next] })}
        options={knownTags.map((tag) => ({ label: tag, value: tag }))}
        placeholder="Remove tag"
        value=""
        width="fit"
      />
      {collections.length > 0 ? (
        <OptionSelect
          aria-label="Add to collection"
          onValueChange={onAddToCollection}
          options={collections.map((collection) => ({
            label: collection.name,
            value: collection.id,
          }))}
          placeholder="Add to collection"
          value=""
          width="fit"
        />
      ) : null}
      <Button onClick={onClear} size="sm" variant="ghost">
        Clear
      </Button>
    </div>
  );
}
