import { useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";
import { frameKeyOf } from "../../../boards/io/frameRenderKey";
import { drawFrameImage } from "../../../cms/frameImage";
import {
  type FrameNodeRef,
  framePicturesIn,
  withFramePictures,
} from "../../../cms/pageFrames";
import { pagesApi } from "../../../services/portfolioService";
import type { BoardItem, BoardWire } from "../../../types";

/**
 * Pages follow this board's frames.
 *
 * A canvas frame put in a page is a picture of the frame (FramePicker). While
 * the board is open, a frame that a page shows and that has changed is drawn
 * again once editing pauses, and every page showing it is saved with the new
 * picture. Nothing needs opening or refreshing: the page, and the live site,
 * have the frame as the board does.
 *
 * A frame picture put in before pictures were marked with their frame is
 * matched by its caption, the frame's name, when exactly one frame here has
 * that name, and marked from then on.
 */

/** Long enough that a drag or a run of typing is one update, not twenty. */
const SETTLE_MS = 2500;

/** Which frame here a page's picture shows, or null. */
const frameFor = (
  ref: FrameNodeRef,
  boardId: string,
  frames: BoardItem[]
): BoardItem | null => {
  if (ref.frameBoard) {
    return ref.frameBoard === boardId
      ? (frames.find((f) => f.id === ref.frameId) ?? null)
      : null;
  }
  const named = frames.filter((f) => (f.body || "Frame") === ref.alt);
  return named.length === 1 ? (named[0] ?? null) : null;
};

/** Brings every page that shows a frame from this board up to date. */
const syncPages = async (
  boardId: string,
  items: BoardItem[],
  wires: BoardWire[]
): Promise<string[]> => {
  const frames = items.filter((item) => item.kind === "frame");
  if (frames.length === 0) {
    return [];
  }
  const summaries = await pagesApi.list();
  const pages = await Promise.all(
    summaries.map((s) => pagesApi.get(s.slug).catch(() => null))
  );
  const drawn = new Map<string, Promise<Record<string, string>>>();
  const draw = (frame: BoardItem) => {
    const known = drawn.get(frame.id);
    if (known) {
      return known;
    }
    const next = drawFrameImage(boardId, frame, items, wires).then((attrs) => ({
      ...attrs,
    }));
    drawn.set(frame.id, next);
    return next;
  };
  const syncPage = async (
    page: NonNullable<(typeof pages)[number]>
  ): Promise<string | null> => {
    const stale = new Map<FrameNodeRef, BoardItem>();
    for (const ref of framePicturesIn(page.content)) {
      const frame = frameFor(ref, boardId, frames);
      if (frame && frameKeyOf(frame, items) !== ref.frameKey) {
        stale.set(ref, frame);
      }
    }
    if (stale.size === 0) {
      return null;
    }
    const fresh = new Map(
      await Promise.all(
        [...new Set(stale.values())].map(
          async (frame) => [frame.id, await draw(frame)] as const
        )
      )
    );
    const content = withFramePictures(page.content, (ref) => {
      const frame = frameFor(ref, boardId, frames);
      const attrs = frame ? fresh.get(frame.id) : undefined;
      // The caption stays as the page has it; only the picture moves on.
      return attrs ? { ...attrs, alt: ref.alt || attrs.alt } : null;
    });
    if (!content) {
      return null;
    }
    // The page's save replaces every field (api/pages/[slug].ts): one left
    // out is not kept but reset — no status is a draft, no icon is none.
    // So the page goes back whole, with only its content new.
    await pagesApi.update(page.slug, {
      content,
      icon: page.icon,
      order: page.order,
      slug: page.slug,
      status: page.status,
      title: page.title,
    });
    return page.title;
  };
  const titles = await Promise.all(
    pages.map((page) => (page ? syncPage(page) : null))
  );
  return titles.filter((title): title is string => Boolean(title));
};

export const usePageFrameSync = ({
  boardId,
  items,
  wires,
}: {
  boardId: string;
  items: BoardItem[];
  wires: BoardWire[];
}) => {
  const latest = useRef({ items, wires });
  latest.current = { items, wires };
  const work = useMemo(
    () =>
      JSON.stringify(
        items
          .filter((item) => item.kind === "frame")
          .map((frame) => [frame.id, frameKeyOf(frame, items)])
      ),
    [items]
  );
  const nextWait = useRef(0);
  // One sync at a time: two at once would each save the page, the later
  // one over the earlier.
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    if (work === "[]") {
      return;
    }
    // The board as it opened is checked too: a page may be behind already.
    const wait = nextWait.current;
    nextWait.current = SETTLE_MS;
    const timer = setTimeout(() => {
      queue.current = queue.current
        .then(() => {
          const { items: now, wires: nowWires } = latest.current;
          return syncPages(boardId, now, nowWires);
        })
        .then((titles) => {
          if (titles.length > 0) {
            toast.success(`Updated on ${titles.join(", ")}`, {
              description: "The page shows the frame as it is now.",
            });
          }
        })
        .catch((err) => {
          toast.error(
            err instanceof Error
              ? err.message
              : "Couldn't update a page with the frame"
          );
        });
    }, wait);
    return () => clearTimeout(timer);
  }, [boardId, work]);
};
