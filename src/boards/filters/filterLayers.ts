import { BLANK_ITEM } from "../../components/admin/boardEditor/placement";
import type { BoardItem } from "../../types";
import { newItemId } from "../io/newItemId";
import { currentImageUrl } from "../itemOutput";
import type { ItemFilter } from "./filterModel";

/**
 * A filter as a layer of its own, laid over a picture and linked to it, as
 * Nexus layers a filter over an image: the picture stays as it is, and the
 * layer above it shows the picture's pixels through the filter.
 *
 * The layer is a picture item whose image is its picture's, with the filter
 * in `config.filter` (so the board, the panel and an export draw it as any
 * filtered picture), and the link in `config.filterLayer`: which picture,
 * and where that picture sits relative to the layer, so a layer cut smaller
 * than its picture shows only that part of it.
 *
 * `followFilterLayers` keeps the two together at the one place every change
 * passes through (useStackedItems): the picture moves or resizes, the layer
 * follows; a layer that covers its whole picture is dragged, the picture
 * comes too; a smaller one moves over its picture alone; the picture goes,
 * its layers go.
 */

export interface FilterLayerLink {
  /** Where the picture is, relative to the layer's top-left corner. */
  box: { h: number; w: number; x: number; y: number };
  /** The picture the layer filters. */
  of: string;
}

type Box = Pick<BoardItem, "height" | "width" | "x" | "y">;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** The layer's link, or null for any item that isn't a filter layer. */
export const filterLayerOf = (
  config: Record<string, unknown> | null | undefined
): FilterLayerLink | null => {
  const raw = config?.filterLayer;
  if (!(isRecord(raw) && typeof raw.of === "string" && isRecord(raw.box))) {
    return null;
  }
  const { h, w, x, y } = raw.box;
  if (![h, w, x, y].every((n) => typeof n === "number" && Number.isFinite(n))) {
    return null;
  }
  return {
    box: { h: h as number, w: w as number, x: x as number, y: y as number },
    of: raw.of,
  };
};

export const isFilterLayer = (item: BoardItem): boolean =>
  filterLayerOf(item.config) !== null;

/** Whether this item is a filter layer over that picture. */
export const isLayerOf = (
  item: BoardItem,
  pictureId: string | null | undefined
): boolean =>
  Boolean(pictureId) && filterLayerOf(item.config)?.of === pictureId;

/** A picture's filter layers, bottom first. */
export const layersOf = (pictureId: string, items: BoardItem[]): BoardItem[] =>
  items
    .filter((i) => filterLayerOf(i.config)?.of === pictureId)
    .sort((a, b) => a.z - b.z);

/** Where the picture is, relative to a layer over it. */
const boxOver = (layer: Box, picture: Box): FilterLayerLink["box"] => ({
  h: picture.height,
  w: picture.width,
  x: picture.x - layer.x,
  y: picture.y - layer.y,
});

/** A new filter layer over the whole of a picture, above it and its layers. */
export const makeFilterLayer = (
  picture: BoardItem,
  filter: ItemFilter,
  items: BoardItem[]
): BoardItem => {
  const url = currentImageUrl(picture);
  const top = Math.max(
    picture.z,
    ...layersOf(picture.id, items).map((l) => l.z)
  );
  return {
    ...BLANK_ITEM,
    body: null,
    config: {
      filter,
      filterLayer: { box: boxOver(picture, picture), of: picture.id },
    },
    height: picture.height,
    id: newItemId(),
    imageUrl: url,
    kind: "reference",
    rotation: picture.rotation,
    thumbUrl: url,
    width: picture.width,
    x: picture.x,
    y: picture.y,
    z: top + 1,
  } as BoardItem;
};

const sameBox = (a: Box, b: Box) =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

const sameSize = (a: Box, b: Box) =>
  a.width === b.width && a.height === b.height;

/** The layer covers its whole picture (and no more): they move as one. */
const covers = (layer: Box, link: FilterLayerLink) =>
  Math.abs(link.box.x) < 0.5 &&
  Math.abs(link.box.y) < 0.5 &&
  Math.abs(link.box.w - layer.width) < 0.5 &&
  Math.abs(link.box.h - layer.height) < 0.5;

/** The layer's box carried from where the picture was to where it is. */
const carried = (layer: Box, was: Box, now: Box): Box => {
  const sx = now.width / Math.max(1, was.width);
  const sy = now.height / Math.max(1, was.height);
  return {
    height: layer.height * sy,
    width: layer.width * sx,
    x: now.x + (layer.x - was.x) * sx,
    y: now.y + (layer.y - was.y) * sy,
  };
};

interface Followed {
  layer: BoardItem;
  /** The picture, moved with its layer; absent when it stays where it is. */
  picture?: BoardItem;
}

/**
 * One layer and its picture after a change: the picture moved or resized,
 * the layer is carried with it; a layer covering its whole picture was
 * dragged, the picture comes too; a layer resized, or a smaller one moved,
 * changes only what part of the picture it filters.
 */
const follow = (
  layer: BoardItem,
  picture: BoardItem,
  link: FilterLayerLink,
  layerWas: BoardItem | undefined,
  pictureWas: BoardItem | undefined
): Followed => {
  const layerMoved = layerWas !== undefined && !sameBox(layerWas, layer);
  const pictureMoved =
    pictureWas !== undefined && !sameBox(pictureWas, picture);
  if (pictureMoved && !layerMoved) {
    return { layer: { ...layer, ...carried(layer, pictureWas, picture) } };
  }
  // Dragged as one: only a move (a resize cuts the layer down to the part of
  // the picture it should filter), and only while it covers all of it.
  if (
    layerMoved &&
    !pictureMoved &&
    sameSize(layerWas, layer) &&
    covers(layerWas, link)
  ) {
    return {
      layer,
      picture: {
        ...picture,
        x: picture.x + layer.x - layerWas.x,
        y: picture.y + layer.y - layerWas.y,
      },
    };
  }
  return { layer };
};

/** The picture's address and the layer's link, kept current. */
const synced = (layer: BoardItem, picture: BoardItem): BoardItem => {
  const link = filterLayerOf(layer.config);
  const box = boxOver(layer, picture);
  const url = currentImageUrl(picture);
  const fresh =
    link &&
    link.box.x === box.x &&
    link.box.y === box.y &&
    link.box.w === box.w &&
    link.box.h === box.h &&
    layer.imageUrl === url;
  if (fresh) {
    return layer;
  }
  return {
    ...layer,
    config: { ...layer.config, filterLayer: { box, of: picture.id } },
    imageUrl: url,
    result: null,
    thumbUrl: url,
  };
};

/**
 * The items after a change, with each filter layer kept on its picture.
 * `before` is what the board held; `after` what the change made of it.
 */
export const followFilterLayers = (
  before: BoardItem[],
  after: BoardItem[]
): BoardItem[] => {
  if (!after.some(isFilterLayer)) {
    return after;
  }
  const was = new Map(before.map((i) => [i.id, i]));
  const byId = new Map(after.map((i) => [i.id, i]));
  let changed = false;

  for (const layer of after) {
    const link = filterLayerOf(layer.config);
    if (!link) {
      continue;
    }
    const picture = byId.get(link.of);
    // Its picture is gone, or the filter was taken off: the layer goes.
    if (!(picture && layer.config?.filter)) {
      byId.delete(layer.id);
      changed = true;
      continue;
    }
    const followed = follow(
      layer,
      picture,
      link,
      was.get(layer.id),
      was.get(picture.id)
    );
    if (followed.picture) {
      byId.set(picture.id, followed.picture);
      changed = true;
    }
    const kept = synced(followed.layer, byId.get(picture.id) ?? picture);
    if (kept !== layer) {
      byId.set(layer.id, kept);
      changed = true;
    }
  }
  return changed
    ? after.flatMap((i) => {
        const now = byId.get(i.id);
        return now ? [now] : [];
      })
    : after;
};
