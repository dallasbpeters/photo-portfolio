import { HugeiconsIcon } from "@hugeicons/react";
import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import Download01Icon from "@hugeicons-pro/core-stroke-standard/Download01Icon";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  ASSET_STATUS_LABELS,
  ASSET_STATUSES,
  type AssetChange,
  type AssetStatus,
} from "../../../config/assetLibrary";
import { brandTag } from "../../../config/brandTags";
import { parseTagInput } from "../../../config/frameInventory";
import { useBrandKits } from "../../hooks/useBrandKits";
import { useTagLabel } from "../../hooks/useTagLabel";
import { assetSkillsApi } from "../../services/assetSkillsApi";
import type { Collection } from "../../types";
import { OptionSelect } from "../ui/option-select";
import { useAssetSkills } from "./AssetSkills";

/** What can be done to everything selected, pinned to the bottom of the view. */
export function AssetBulkBar({
  collections,
  count,
  knownTags,
  onAddToCollection,
  onChange,
  onClear,
  onDelete,
  onExport,
  onRan,
  onShare,
  urls,
}: {
  collections: Collection[];
  count: number;
  knownTags: string[];
  onAddToCollection: (id: string) => void;
  onChange: (change: AssetChange) => void;
  onClear: () => void;
  /** Asks first, then deletes everything selected. */
  onDelete: () => void;
  /** Saves the selected files to this computer (assetExport.ts). */
  onExport: () => Promise<void>;
  /** After a skill has run: the library read again, with its results. */
  onRan: () => void;
  /** Opens the share with a client, for the files selected (LibraryShare). */
  onShare: () => void;
  urls: string[];
}) {
  const [tagText, setTagText] = useState("");
  const [exporting, setExporting] = useState(false);
  const { kits } = useBrandKits();
  const label = useTagLabel();
  const { data: skillState } = useAssetSkills();
  const skills = skillState?.skills ?? [];
  const runSkill = async (skillId: string) => {
    const skill = skills.find((s) => s.id === skillId);
    if (skill?.output === "actions") {
      const taskToast = toast.loading(`${skill.name}: working…`);
      try {
        const done = await assetSkillsApi.runTask(skillId, urls);
        toast.success(skill.name, {
          description: done.report,
          duration: 15_000,
          id: taskToast,
        });
        onRan();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "The task couldn't run", {
          id: taskToast,
        });
      }
      return;
    }
    const toastId = toast.loading(`${skill?.name}: 0 of ${urls.length}`);
    try {
      const done = await assetSkillsApi.runSkill(skillId, urls, (n) =>
        toast.loading(`${skill?.name}: ${n} of ${urls.length}`, { id: toastId })
      );
      toast.success(
        `${skill?.name}: ${done.done} done${done.failed ? `, ${done.failed} failed` : ""}${done.skipped ? `, ${done.skipped} skipped` : ""}`,
        { id: toastId }
      );
      onRan();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The skill couldn't run", {
        id: toastId,
      });
    }
  };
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
        options={knownTags.map((tag) => ({ label: label(tag), value: tag }))}
        placeholder="Remove tag"
        value=""
        width="fit"
      />
      {kits.length > 0 ? (
        <OptionSelect
          aria-label="Add to a brand"
          onValueChange={(next) => onChange({ addTags: [next] })}
          options={kits.map((kit) => ({
            label: kit.name,
            value: brandTag(kit.id),
          }))}
          placeholder="Add to brand"
          value=""
          width="fit"
        />
      ) : null}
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
      {skills.length > 0 ? (
        <OptionSelect
          aria-label="Run a skill"
          onValueChange={(id) => void runSkill(id)}
          options={skills.map((skill) => ({
            label: skill.name,
            value: skill.id,
          }))}
          placeholder="Run a skill"
          value=""
          width="fit"
        />
      ) : null}
      <Button
        disabled={exporting}
        onClick={async () => {
          setExporting(true);
          await onExport();
          setExporting(false);
        }}
        size="sm"
        type="button"
        variant="outline"
      >
        <HugeiconsIcon icon={Download01Icon} />
        {exporting ? "Exporting…" : "Export"}
      </Button>
      <Button onClick={onShare} size="sm" type="button" variant="outline">
        Share with a client
      </Button>
      <Button onClick={onDelete} size="sm" type="button" variant="outline">
        <HugeiconsIcon icon={Delete02Icon} />
        Delete
      </Button>
      <Button onClick={onClear} size="sm" variant="ghost">
        Clear
      </Button>
    </div>
  );
}
