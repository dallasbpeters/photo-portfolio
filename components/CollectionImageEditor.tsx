import { toast } from "sonner";
import { PhotoEditorShell } from "../editor/ui/PhotoEditorShell";
import { announceImageSwap } from "../services/collectionImageLinks";
import { collectionsApi } from "../services/libraryService";
import { portfolioService } from "../services/portfolioService";
import type { CollectionItem } from "../types";

interface CollectionImageEditorProps {
  collectionId: string;
  item: CollectionItem;
  onClose: () => void;
  /** Called with the item once it points at the edited picture. */
  onSaved: (updated: CollectionItem) => void;
}

/** The edited picture's size, so the item's width and height stay true. */
const sizeOf = async (
  blob: Blob
): Promise<{ height: number | null; width: number | null }> => {
  try {
    const bitmap = await createImageBitmap(blob);
    const size = { height: bitmap.height, width: bitmap.width };
    bitmap.close();
    return size;
  } catch {
    return { height: null, width: null };
  }
};

/**
 * The photo editor for one picture in a collection, as PhotoEditor is for a
 * portfolio photo: the editor hands back a graded blob, and this uploads it
 * and points the item at it. Every placed copy follows, as a kit logo's do.
 */
export function CollectionImageEditor({
  collectionId,
  item,
  onClose,
  onSaved,
}: CollectionImageEditorProps) {
  const handleSave = async (blob: Blob, extension: string): Promise<void> => {
    const toastId = toast.loading("Saving changes…");
    try {
      const file = new File([blob], `${item.id}.${extension}`, {
        type: blob.type,
      });
      const [{ url }, size] = await Promise.all([
        portfolioService.uploadImageFile(file, undefined, "collections/edited"),
        sizeOf(blob),
      ]);
      const updated = await collectionsApi.replaceItemImage(
        collectionId,
        item.id,
        { ...size, url }
      );
      // Open canvases swap their copies too (useCollectionImageFollow).
      announceImageSwap({ from: item.url, to: updated.url });
      toast.success("Changes saved", { id: toastId });
      onSaved(updated);
      onClose();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save changes",
        { id: toastId }
      );
      // Rethrow so the editor stays open with the edit intact.
      throw error;
    }
  };

  return (
    <PhotoEditorShell
      imageUrl={item.url}
      onClose={onClose}
      onSave={handleSave}
      title={item.title ?? item.alt ?? "Collection picture"}
    />
  );
}
