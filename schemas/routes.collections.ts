import { z } from "zod";
import {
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
} from "./collections";
import type { Operation } from "./routes";

/**
 * Collections and the images API. See schemas/routes.ts for what an entry is.
 *
 * `/api/collections` answers several jobs on one path, picked by the query
 * string, because the project is at Vercel's function limit (the comment at
 * the top of api/collections/index.ts lists them all). Only the collections
 * themselves, the image search and the images API are described here. The
 * asset library, portal, skills, feedback and gallery modes on the same path
 * are not yet.
 */

const CollectionsQuery = z.object({
  images: z
    .string()
    .optional()
    .describe(
      "The images API, for other sites: `collections` for every collection with its count, a collection id for its images, `kit:<kitId>` for a brand kit's image library, or `image:<imageId>` for one image (as { image, collection }). Needs the images key, not a bearer token."
    ),
  key: z
    .string()
    .optional()
    .describe(
      "The images key, for a tool that cannot send the x-images-key header. Images API only."
    ),
  kind: z
    .enum(["image", "video"])
    .optional()
    .describe("Images API only: only pictures, or only videos."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(500)
    .optional()
    .describe("Images API only. Default 100."),
  offset: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Images API only. Default 0."),
  pending: z
    .string()
    .optional()
    .describe(
      "Any value: how many images have no description yet, as { left }."
    ),
  search: z
    .string()
    .optional()
    .describe(
      "Images from the photo library and every collection, by words, color and mood (for example `warm amber poster`, or a hex color). Up to 60, best first. Cut at 200 characters."
    ),
});

const CollectionQuery = z.object({
  part: z
    .literal("clients")
    .optional()
    .describe("The signed-in clients the collection is shared with."),
});

export const COLLECTION_OPERATIONS: Record<string, Operation> = {
  "DELETE /api/collections/{id}": {
    auth: true,
    body: CollectionItemRemove,
    description:
      "With an itemId, removes that one item. Without one, removes the collection and all its items. The files they point at are kept: they may be on a board or in another collection.",
    status: 204,
    summary: "Remove an item, or the whole collection.",
  },
  "GET /api/collections": {
    auth: true,
    description:
      "With no query: every collection, newest change first, each with its item count (no items). With `search`: matching images. With `pending`: how many images wait for a description. With `images`: the images API for other sites and apps, open to any origin, read only, behind the images key (`IMAGES_API_KEY`) instead of a bearer token.",
    imagesKey: true,
    query: CollectionsQuery,
    response: z.union([
      z.array(Collection),
      z.array(ImageHit),
      z.object({ left: z.number() }),
      ImagesCollectionList,
      ImagesCollection,
    ]),
    summary: "List collections, search images, or read the images API.",
  },
  "GET /api/collections/{id}": {
    auth: true,
    query: CollectionQuery,
    response: Collection,
    summary: "One collection, with its items in their order.",
  },
  "PATCH /api/collections/{id}": {
    auth: true,
    body: z.union([CollectionUpdate, CollectionItemReplace]),
    description:
      "With an itemId, replaces that item's picture with an edited one and returns the item. Without one, changes the collection and returns it with its items.",
    response: z.union([Collection, CollectionItem]),
    summary: "Change a collection, or replace one of its pictures.",
  },
  "POST /api/collections": {
    auth: true,
    body: CollectionCreate,
    description:
      'The same path also takes { action: "describe" } (describe the next few images with no description), and the asset library, skills and Airtable actions, which are not described here yet.',
    response: Collection,
    status: 201,
    summary: "Make a collection.",
  },
  "POST /api/collections/{id}": {
    auth: true,
    body: CollectionItemAdd,
    description:
      'Adds one picture or video, after the last one. A collection holds 500 items; the 501st is refused with 409. The same path also takes the gallery link actions { action: "share" | "shares" | "updateShare" | "revokeShare" }, not described here yet.',
    response: CollectionItem,
    status: 201,
    summary: "Add an item to a collection.",
  },
};
