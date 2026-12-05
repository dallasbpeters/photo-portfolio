import type { CSSProperties, ReactNode } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  GUIDE_SLOTS,
  type GuideSlot,
  type GuideSlotId,
} from "../../../config/guideSlots.js";
import { pageDesignOf } from "../../../config/pageDesign.js";
import { PageDesignView } from "../../boards/pages/PageDesignView";
import { imageOf } from "../../boards/tools/itemContext";
import { readPostBoard } from "../../services/socialPostService";
import type { BoardItem } from "../../types";
import { PageLoader } from "../ui/PageLoader";
import { FramePicture, GUIDE_BAND_WIDTH } from "./GuideSocialPosts";
import { SlotImage } from "./SlotImage";
import "./GuideHub.css";

/**
 * The parts every section of the brand guide is built from: a block with its
 * label on the left and its content on the right, a slot that shows a picture
 * placed from a canvas, and copying a value with one click.
 */

export const copyText = (value: string, what = value) => {
  void navigator.clipboard?.writeText(value);
  toast.success(`${what} copied`);
};

/** A block in a section: a hairline above, its label left, content right. */
export function HubBlock({
  children,
  label,
  wide,
}: {
  children: ReactNode;
  label: string;
  /** Content that takes the whole width, its label above it. */
  wide?: boolean;
}) {
  return (
    <div className={wide ? "hub-block hub-block--wide" : "hub-block"}>
      <h3 className="hub-block__label">{label}</h3>
      <div className="hub-block__body">{children}</div>
    </div>
  );
}

/** A slot's item, live from its board; nothing loads without a board. */
export function useSlotItem(boardId: string | null, itemId: string) {
  // The same key as the social posts, so a board shown twice loads once.
  const { data: board, error } = useSWR(
    boardId ? ["guide-social-board", boardId] : null,
    () => readPostBoard(boardId ?? ""),
    { refreshInterval: 5000 }
  );
  const items = board?.items ?? [];
  return {
    item: items.find((i) => i.id === itemId),
    items,
    loading: !(error || board),
  };
}

function SlotPicture({
  boardId,
  item,
  items,
  loading,
}: {
  boardId: string;
  item: BoardItem | undefined;
  items: BoardItem[];
  loading: boolean;
}) {
  if (!item) {
    return (
      <p className="hub-slot__status" role="status">
        {loading ? (
          <PageLoader label="Loading the picture" size={20} />
        ) : (
          "The picture is no longer on its board."
        )}
      </p>
    );
  }
  if (item.kind === "frame") {
    const page = pageDesignOf(item.config ?? null);
    return page ? (
      <PageDesignView fitToBounds page={page} />
    ) : (
      <FramePicture
        boardId={boardId}
        frame={item}
        items={items}
        shownAt={GUIDE_BAND_WIDTH}
      />
    );
  }
  const url = imageOf(item);
  return url ? (
    <SlotImage item={item} url={url} />
  ) : (
    <p className="hub-slot__status">This item has no picture.</p>
  );
}

function FilledSlot({
  caption,
  ratio,
  slot,
}: {
  caption?: string;
  ratio: string;
  slot: GuideSlot;
}) {
  const { item, items, loading } = useSlotItem(slot.boardId, slot.itemId);
  // A typed caption wins; else the frame's own name, as it reads on the board.
  const words = slot.caption ?? caption ?? item?.body?.trim();
  return (
    <figure className="hub-slot">
      <div
        className="hub-slot__picture"
        style={
          {
            // The same shape as a number, for a view that fits it to a box
            // both ways (the reel's large view).
            "--slot-ratio":
              ratio === "auto"
                ? (item?.width ?? 6) / Math.max(1, item?.height ?? 3)
                : undefined,
            aspectRatio:
              ratio === "auto"
                ? `${item?.width ?? 16} / ${item?.height ?? 9}`
                : ratio,
          } as CSSProperties
        }
      >
        <SlotPicture
          boardId={slot.boardId}
          item={item}
          items={items}
          loading={loading}
        />
      </div>
      {words ? (
        <figcaption className="hub-slot__caption">{words}</figcaption>
      ) : null}
    </figure>
  );
}

/** Whether any of these slots has a picture placed in it. */
export const hasSlot = (doc: BrandKitDoc, ...slots: GuideSlotId[]): boolean =>
  doc.guideSlots.some((s) => slots.includes(s.slot));

/** Whether any slot in a section of the guide is filled (guideSlots.ts). */
export const sectionHasSlots = (doc: BrandKitDoc, section: string): boolean =>
  hasSlot(
    doc,
    ...GUIDE_SLOTS.filter((s) => s.section === section).map((s) => s.id)
  );

/**
 * A place for a picture from a canvas: the item, live from its board. An
 * empty slot shows nothing, so a brand not yet worked on has no blank boxes;
 * a slot is filled from the board, with Guide slot.
 */
export function GuideSlotView({
  caption,
  doc,
  ratio = "16 / 9",
  slot,
}: {
  caption?: string;
  doc: BrandKitDoc;
  /** The slot's shape, as a CSS aspect ratio; "auto" takes the item's. */
  ratio?: string;
  slot: GuideSlotId;
}) {
  const filled = doc.guideSlots.find((s) => s.slot === slot);
  if (filled) {
    return <FilledSlot caption={caption} ratio={ratio} slot={filled} />;
  }
  return null;
}

/** What a filled slot is called: its typed caption, else its item's name. */
export function SlotCaption({ slot }: { slot: GuideSlot }) {
  const { item } = useSlotItem(slot.boardId, slot.itemId);
  return <>{slot.caption ?? item?.body?.trim() ?? ""}</>;
}

/**
 * Each filled slot's shape, width over height, from its item on its board:
 * 4:3 until the board loads. The boards load under the same key as a
 * single slot's, so nothing loads twice.
 */
export function useSlotRatios(slots: GuideSlot[]): number[] {
  const boards = [...new Set(slots.map((s) => s.boardId))].sort();
  // Each board's items by the id it was asked for: the answer is not relied
  // on to name itself, and one board that fails to load spoils no other.
  const { data } = useSWR(
    boards.length > 0 ? ["guide-slot-boards", ...boards] : null,
    async () => {
      const read = await Promise.allSettled(
        boards.map((id) => readPostBoard(id))
      );
      return new Map(
        read.flatMap((r, i) =>
          r.status === "fulfilled" ? [[boards[i], r.value.items ?? []]] : []
        )
      );
    }
  );
  return slots.map((slot) => {
    const item = data?.get(slot.boardId)?.find((i) => i.id === slot.itemId);
    const w = Number(item?.width);
    const h = Number(item?.height);
    return w > 0 && h > 0 ? w / h : 4 / 3;
  });
}
