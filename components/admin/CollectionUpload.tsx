import { Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { uploadClip } from "../../boards/io/uploadClip";
import { isVideoUploadType, UPLOAD_TYPES } from "../../config/uploads";
import { collectionsApi } from "../../services/libraryService";
import { portfolioService } from "../../services/portfolioService";
import type { CollectionItem } from "../../types";
import { Button } from "../ui/button";
import { CollectionSortSelect } from "./CollectionSortSelect";
import { SendToAirtable } from "./SendToAirtable";
import "./CollectionUpload.css";

/** Uploaded into a collection: kept apart from the portfolio's own photos. */
const FOLDER = "collections/uploads";

/** A file name's extension, dropped to make the item's title. */
const EXTENSION = /\.[^.]+$/;

/** A picture's own size, read before it is sent; null for a clip. */
const sizeOf = async (file: File) => {
  if (isVideoUploadType(file.type)) {
    return null;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const size = { height: bitmap.height, width: bitmap.width };
    bitmap.close();
    return size;
  } catch {
    return null;
  }
};

/**
 * Pictures and clips from this computer, added to a collection: one or
 * many at once, each kept as our own file and then added in order.
 */
export function CollectionUpload({
  collectionId,
  onAdded,
}: {
  collectionId: string;
  onAdded: (item: CollectionItem) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [left, setLeft] = useState(0);

  const addOne = async (file: File) => {
    try {
      const video = isVideoUploadType(file.type);
      const size = await sizeOf(file);
      const { url } = video
        ? await uploadClip(file, undefined, FOLDER)
        : await portfolioService.uploadImageFile(file, undefined, FOLDER);
      onAdded(
        await collectionsApi.addItem(collectionId, {
          height: size?.height ?? null,
          kind: video ? "video" : "image",
          title: file.name.replace(EXTENSION, ""),
          url,
          width: size?.width ?? null,
        })
      );
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : `Couldn't upload ${file.name}`
      );
    } finally {
      setLeft((n) => n - 1);
    }
  };

  const take = async (files: File[]) => {
    setLeft(files.length);
    // In order, one at a time: the collection keeps them as chosen.
    await files.reduce<Promise<void>>(
      (before, file) => before.then(() => addOne(file)),
      Promise.resolve()
    );
  };

  return (
    <>
      <Button
        aria-busy={left > 0}
        onClick={() => input.current?.click()}
        type="button"
        variant="ghost"
      >
        <Upload aria-hidden size={14} />
        {left > 0 ? `Uploading ${left}…` : "Upload"}
      </Button>
      <input
        accept={UPLOAD_TYPES.join(",")}
        aria-label="Upload to the collection"
        hidden
        multiple
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          void take(files);
        }}
        ref={input}
        type="file"
      />
    </>
  );
}

/**
 * An open collection's tools above its pictures, in one row at the right:
 * Sort, Upload, and Send to Airtable.
 */
export function CollectionToolbar({
  collectionId,
  items,
  setItems,
}: {
  collectionId: string;
  items: CollectionItem[];
  setItems: (
    update: (all: CollectionItem[] | null) => CollectionItem[]
  ) => void;
}) {
  return (
    <div className="collection-toolbar">
      {items.length > 1 ? (
        <CollectionSortSelect
          collectionId={collectionId}
          onSorted={(sorted) => setItems(() => sorted.items ?? [])}
        />
      ) : null}
      <CollectionUpload
        collectionId={collectionId}
        onAdded={(item) =>
          setItems((all) =>
            all?.some((i) => i.id === item.id) ? all : [...(all ?? []), item]
          )
        }
      />
      {items.length > 0 ? <SendToAirtable collectionId={collectionId} /> : null}
    </div>
  );
}
