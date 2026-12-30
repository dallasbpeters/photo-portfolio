import { uploadTypeOf } from "../../../config/uploads";
import type { BrandKit } from "../../../services/brandKitService";
import { collectionsApi } from "../../../services/libraryService";
import { portfolioService } from "../../../services/portfolioService";
import { type KitEntry, PICTURE_RULES } from "./plan";
import { folderOf } from "./runKitSync";
import { fromBase64, runPart } from "./runPart";

/**
 * One kit's library collection (doc.libraryCollectionId) brought into step
 * with its Pictures folder on the Mac, as runKitSync does its logos: the
 * same runner (runPart), through the desktop app's folder calls
 * (kitSync.mjs parts), with the picture rules. A photo dropped into the
 * folder becomes a picture in the collection; one edited on the Mac takes
 * that item's place. The changes go to the collection, not the kit, so the
 * kit's document is never saved here.
 *
 * Needs a desktop build that syncs Pictures (`parts`) and a kit with a
 * linked collection; without either, nothing.
 */

const PART: KitSyncPart = "Pictures";
/** The most a collection holds (api/_lib/collections.ts MAX_COLLECTION_ITEMS). */
const MAX_PICTURES = 500;
/** Where a picture from the Mac is stored, as CollectionUpload stores one. */
const FOLDER = "collections/uploads";

interface PictureEntry extends KitEntry {
  id: string;
}

const picturesOf = async (collectionId: string): Promise<PictureEntry[]> =>
  ((await collectionsApi.get(collectionId)).items ?? [])
    .filter((item) => item.kind === "image")
    .map((item) => ({
      id: item.id,
      label: item.title?.trim() || PICTURE_RULES.untitled,
      url: item.url,
    }));

export const runPicturesSync = async (
  sync: KitSyncBridge,
  kit: BrandKit
): Promise<string[]> => {
  const { parts } = sync;
  const collectionId = kit.resolvedDoc?.libraryCollectionId;
  if (!(parts && collectionId)) {
    return [];
  }
  const folder = folderOf(kit);
  const entries = await picturesOf(collectionId);
  const fullLine = (name: string) =>
    `${kit.name}'s collection is full, so ${name} wasn't added`;
  return runPart<PictureEntry>(
    {
      list: () => parts.list(folder, PART),
      read: (name) => parts.read(folder, PART, name),
      saveManifest: (record) => parts.saveManifest(folder, PART, record),
      write: (name, base64) => parts.write(folder, PART, name, base64),
    },
    {
      addedLine: (label) => `Added ${label} to ${kit.name}'s pictures`,
      apply: async ({ added, replaced }) => {
        const lines: string[] = [];
        if (replaced.size > 0) {
          // The collection as it is now, so an item moved meanwhile is found.
          const now = await picturesOf(collectionId);
          for (const [from, to] of replaced) {
            const item = now.find((p) => p.url === from);
            if (item) {
              // biome-ignore lint/performance/noAwaitInLoops: one at a time.
              await collectionsApi.replaceItemImage(collectionId, item.id, {
                url: to,
              });
            }
          }
        }
        const dropped: string[] = [];
        for (const { name, url } of added) {
          const title = name.replace(PICTURE_RULES.fileEnding, "").trim();
          try {
            // biome-ignore lint/performance/noAwaitInLoops: in order.
            await collectionsApi.addItem(collectionId, {
              kind: "image",
              title: title || null,
              url,
            });
            lines.push(`Added ${title || name} to ${kit.name}'s pictures`);
          } catch {
            // Full, most likely: unrecorded, so it is tried again.
            dropped.push(name);
            lines.push(fullLine(name));
          }
        }
        return { dropped, lines };
      },
      entries,
      // Not read: `apply` takes the changes, so the kit's doc isn't used.
      entriesOf: () => entries,
      fullLine,
      id: kit.id,
      max: MAX_PICTURES,
      newEntry: (label, url) => ({ id: "", label, url }),
      rules: PICTURE_RULES,
      upload: async (name, base64) => {
        const file = new File([fromBase64(base64)], name, {
          type: uploadTypeOf({ name, type: "" }),
        });
        return (await portfolioService.uploadImageFile(file, undefined, FOLDER))
          .url;
      },
      withEntries: (doc) => doc,
    }
  );
};
