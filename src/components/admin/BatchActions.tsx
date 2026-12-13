import { HugeiconsIcon } from "@hugeicons/react";
import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import Download01Icon from "@hugeicons-pro/core-stroke-standard/Download01Icon";
import type { AdminDataResult } from "../../hooks/useAdminData";
import type { PhotoSelectionResult } from "../../hooks/usePhotoSelection";
import { Button } from "../ui/button";
import { CategoryPicker } from "./CategoryPicker";

/**
 * What can be done to the selected photos of the library: move them to a
 * category, download them, delete them, or let the selection go.
 */
interface BatchActionsProps {
  categoryOptionsDisabled: boolean;
  data: AdminDataResult;
  selection: PhotoSelectionResult;
}

export const BatchActions = ({
  categoryOptionsDisabled,
  data,
  selection,
}: BatchActionsProps) => (
  <section
    aria-label="Batch actions for selected photos"
    className="flex w-full flex-col gap-2 md:ml-auto md:w-auto md:flex-row md:items-center"
  >
    <span className="shrink-0 text-sm text-white/90 uppercase tracking-widest">
      {selection.selectedIds.length} selected
    </span>
    <div className="w-full min-w-0 md:max-w-48 md:flex-1">
      <CategoryPicker
        categories={data.categories}
        className="[&_label]:sr-only"
        disabled={categoryOptionsDisabled}
        id="batch-category"
        isCreating={data.isSavingCategory}
        label="Category"
        onChange={selection.setBatchCategoryId}
        onCreate={data.createCategoryFromLabel}
        value={selection.batchCategoryId}
      />
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Button
        disabled={
          selection.isBatchUpdating ||
          selection.isBatchDeleting ||
          categoryOptionsDisabled
        }
        onClick={() => void selection.batchSetCategory()}
        size="sm"
        type="button"
        variant="default"
      >
        {selection.isBatchUpdating ? "Applying…" : "Set category"}
      </Button>
      <Button
        disabled={selection.isBatchDownloading || selection.isBatchDeleting}
        onClick={() => void selection.batchDownload()}
        size="sm"
        type="button"
        variant="outline"
      >
        <HugeiconsIcon icon={Download01Icon} size={14} />
        {selection.isBatchDownloading ? "Downloading…" : "Download"}
      </Button>
      <Button
        disabled={selection.isBatchDeleting || selection.isBatchUpdating}
        onClick={() => void selection.batchDelete()}
        size="sm"
        tone="danger"
        type="button"
        variant="outline"
      >
        <HugeiconsIcon icon={Delete02Icon} size={14} />
        {selection.isBatchDeleting ? "Deleting…" : "Delete"}
      </Button>
      <Button
        disabled={selection.isBatchDeleting || selection.isBatchUpdating}
        onClick={selection.clear}
        size="sm"
        type="button"
        variant="ghost"
      >
        Clear
      </Button>
    </div>
  </section>
);
