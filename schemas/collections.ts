import { z } from "zod";
import { COLLECTION_SORTS } from "../config/collectionSort";

/**
 * Collections, and the images API that reads them.
 *
 * Shapes are those of api/_lib/collections.ts (`rowToCollectionDto`,
 * `rowToItemDto`), api/_lib/imageSearch.ts (`ImageHit`) and
 * api/_lib/imagesApi.ts (`ApiImage` and its answers).
 */

const kind = z.enum(["image", "video"]);

export const CollectionItem = z
  .object({
    alt: z.string().nullable(),
    height: z.number().nullable(),
    id: z.string(),
    kind,
    title: z.string().nullable(),
    url: z.string(),
    width: z.number().nullable(),
  })
  .meta({ id: "CollectionItem" });

export const Collection = z
  .object({
    coverUrl: z
      .string()
      .nullable()
      .describe("The cover chosen, else the first item's picture."),
    createdAt: z.string(),
    description: z.string().nullable(),
    id: z.string(),
    itemCount: z.number().optional().describe("In the list only."),
    items: z
      .array(CollectionItem)
      .optional()
      .describe("For one collection only, in its own order."),
    name: z.string(),
    updatedAt: z.string(),
  })
  .meta({ id: "Collection" });

export const CollectionCreate = z
  .object({
    description: z.string().optional().describe("Cut at 600 characters."),
    name: z.string().min(1).describe("Cut at 120 characters."),
  })
  .meta({ id: "CollectionCreate" });

const sortValues = COLLECTION_SORTS.map((s) => s.value) as [
  (typeof COLLECTION_SORTS)[number]["value"],
  ...(typeof COLLECTION_SORTS)[number]["value"][],
];

export const CollectionUpdate = z
  .object({
    coverUrl: z.string().nullable().optional().describe("null clears it."),
    description: z.string().nullable().optional().describe("null clears it."),
    name: z.string().min(1).optional().describe("Cut at 120 characters."),
    sort: z
      .enum(sortValues)
      .optional()
      .describe("Puts the items in this order, once."),
  })
  .describe("Only the keys sent are changed.")
  .meta({ id: "CollectionUpdate" });

export const CollectionItemReplace = z
  .object({
    itemId: z.string(),
    url: z
      .string()
      .describe(
        "The edited picture. Every copy of the old one (canvases, pages, kits) takes it too."
      ),
  })
  .meta({ id: "CollectionItemReplace" });

export const CollectionItemAdd = z
  .object({
    alt: z.string().optional().describe("Cut at 200 characters."),
    copy: z
      .boolean()
      .optional()
      .describe(
        "Copy the picture into this site's store first, instead of linking to it."
      ),
    height: z.number().optional(),
    kind: kind.optional(),
    title: z.string().optional().describe("Cut at 200 characters."),
    url: z
      .string()
      .describe(
        "A public http(s) URL. Adding the same one again returns the item already there."
      ),
    width: z.number().optional(),
  })
  .meta({ id: "CollectionItemAdd" });

export const CollectionItemRemove = z
  .object({
    itemId: z
      .string()
      .optional()
      .describe("Removes that item. Without it the whole collection goes."),
  })
  .meta({ id: "CollectionItemRemove" });

export const ImageHit = z
  .object({
    colors: z.array(z.string()),
    description: z.string().nullable(),
    height: z.number().nullable(),
    id: z.string(),
    source: z.enum(["collection", "photo"]),
    title: z.string().nullable(),
    url: z.string(),
    width: z.number().nullable(),
  })
  .meta({ id: "ImageHit" });

export const ApiImage = z
  .object({
    alt: z.string().nullable(),
    colors: z.array(z.string()),
    createdAt: z.string(),
    description: z.string().nullable(),
    height: z.number().nullable(),
    id: z.string(),
    kind,
    title: z.string().nullable(),
    url: z.string(),
    width: z.number().nullable(),
  })
  .meta({ id: "ApiImage" });

export const ImagesCollectionList = z
  .object({
    collections: z.array(
      z.object({
        description: z.string().nullable(),
        id: z.string(),
        imageCount: z.number(),
        name: z.string(),
        updatedAt: z.string(),
      })
    ),
  })
  .meta({ id: "ImagesCollectionList" });

export const ImagesCollection = z
  .object({
    collection: z.object({ id: z.string(), name: z.string() }),
    images: z.array(ApiImage),
    total: z.number().describe("Before limit and offset."),
  })
  .meta({ id: "ImagesCollection" });

/** Named for the generated document. See NAMED_SCHEMAS in ./domain. */
export const COLLECTION_SCHEMAS = {
  ApiImage,
  Collection,
  CollectionCreate,
  CollectionItem,
  CollectionItemAdd,
  CollectionItemRemove,
  CollectionItemReplace,
  CollectionUpdate,
  ImageHit,
  ImagesCollection,
  ImagesCollectionList,
} as const;
