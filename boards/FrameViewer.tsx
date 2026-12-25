import { HugeiconsIcon } from "@hugeicons/react";
import ArrowLeft01Icon from "@hugeicons-pro/core-stroke-standard/ArrowLeft01Icon";
import ArrowRight01Icon from "@hugeicons-pro/core-stroke-standard/ArrowRight01Icon";
import Cancel01Icon from "@hugeicons-pro/core-stroke-standard/Cancel01Icon";
import Download01Icon from "@hugeicons-pro/core-stroke-standard/Download01Icon";
import Link01Icon from "@hugeicons-pro/core-stroke-standard/Link01Icon";
import { AnimatePresence, motion, type PanInfo } from "motion/react";
import { useCallback, useEffect } from "react";
import { toast } from "sonner";
import type { BoardItem } from "../types";
import { downloadImage } from "./io/downloadImage";
import { currentImageUrl } from "./itemOutput";
import "./FrameViewer.css";
import { FrameSlide } from "./present/FrameSlide";

/**
 * One frame of a published board, full screen.
 *
 * A published board is a single wide canvas, and what somebody actually wants to
 * look at is usually a *group* — the five logo studies, the deck mockups. A frame
 * already is that group, so this gives one an address and a way to be looked
 * through: the pictures it contains, one at a time, at the size of the window.
 *
 * Deliberately not the photo Lightbox. That one is built on `Photo` — optimised
 * sources, a browser-chrome mock, a link to a photo page — and a board item is
 * none of those things. Sharing it would have meant making both components
 * describe both shapes.
 *
 * The contents are whatever the frame geometrically owns, resolved by the
 * caller with `containedBy` so the innermost-frame rule holds: a frame inside
 * this one keeps its own pictures.
 *
 * Three ways through it, because the three are how people actually hold the
 * thing: arrow keys at a desk, the buttons with a pointer, a thumb on a phone.
 */

/**
 * How far, or how fast, a drag has to be to count as a swipe.
 *
 * Both deliberately low. The cost of over-reading a swipe is one picture in the
 * wrong direction, undone by swiping back; the cost of under-reading one is a
 * viewer that appears not to respond to touch at all.
 */
const SWIPE_DISTANCE = 56;
const SWIPE_VELOCITY = 320;

export interface FrameViewerProps {
  index: number;
  /** Everything the frame owns that has a picture, in board order. */
  items: BoardItem[];
  /** This frame's own URL, offered for copying. Absent when unpublished. */
  link?: string | null;
  /**
   * A designed frame, drawn live with the same layer code as the board, so
   * it looks exactly as it does there. The picture in `items` is still what
   * Download saves.
   */
  live?: { frame: BoardItem; layers: BoardItem[] } | null;
  /** The frame's own name, for the caption and the document title. */
  name: string;
  onClose: () => void;
  /**
   * Saves a designed frame drawn as one picture. With it, Download saves
   * the frame as it is shown, not the first picture inside it (which for a
   * pasted web address was a link to that page).
   */
  onDownload?: (() => void) | null;
  /** Moves within the frame. The caller owns the index so the URL can follow. */
  onIndex: (index: number) => void;
}

/** The picture, or a designed frame drawn live, or a note that there is none. */
function ViewerPicture({
  alt,
  drag,
  live,
  onDragEnd,
  url,
}: {
  alt: string;
  drag: boolean;
  live: FrameViewerProps["live"];
  onDragEnd: (
    event: MouseEvent | PointerEvent | TouchEvent,
    info: PanInfo
  ) => void;
  url: string | null;
}) {
  return (
    <>
      {live ? (
        <div className="frame-viewer__live">
          <FrameSlide frame={live.frame} layers={live.layers} />
        </div>
      ) : null}
      {!live && url ? (
        // biome-ignore lint/correctness/useImageSize: the viewer is position:fixed inset:0, so its box is the window and never depends on the picture — there is no layout for a dimension hint to stabilise. Worse, the only dimensions available here are the item's *board box* in canvas units, which for a pinned photograph is nothing like its pixel size: as presentational hints they pinned a 1600px picture to 205px in the middle of a black screen
        <motion.img
          alt={alt}
          className="frame-viewer__image"
          // Only when there is somewhere to go: a lone picture that slid under
          // the finger and sprang back would be promising a second one.
          drag={drag ? "x" : false}
          // Pinned, so the picture never travels — it gives under the finger
          // and returns. The gesture is a page turn, not a thing being moved.
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.2}
          // The browser's own image drag, which otherwise starts a ghost
          // thumbnail mid-swipe and swallows the pointer.
          draggable={false}
          dragMomentum={false}
          // Keyed on the URL so moving between pictures animates rather than
          // swapping the same element's src, which shows the old picture
          // stretched to the new one's box for a frame.
          key={url}
          onDragEnd={onDragEnd}
          src={url}
          transition={{ duration: 0.15 }}
        />
      ) : null}
      {live || url ? null : (
        <p className="frame-viewer__empty">
          Nothing in this frame has a picture yet.
        </p>
      )}
    </>
  );
}

export function FrameViewer({
  index,
  items,
  link,
  live = null,
  name,
  onClose,
  onDownload = null,
  onIndex,
}: FrameViewerProps) {
  const count = items.length;
  /*
   * Wrapping, because a frame is a set rather than a sequence.
   *
   * There is no "end" of a group of five mockups — going right from the last one
   * should return to the first, which is what somebody flicking through expects.
   * Modulo on a possibly-negative index needs the double remainder.
   */
  const step = useCallback(
    (by: number) => {
      if (count > 0) {
        onIndex((((index + by) % count) + count) % count);
      }
    },
    [count, index, onIndex]
  );

  /*
   * A thumb, as the third way through.
   *
   * Distance *or* velocity, not distance alone: a fast flick barely travels
   * before the finger leaves the glass, and requiring it to cross the picture
   * makes the gesture feel unresponsive on exactly the device it exists for. A
   * slow deliberate drag has no velocity to speak of, so it is judged on
   * distance. Either one is enough.
   */
  const onDragEnd = useCallback(
    (_event: MouseEvent | PointerEvent | TouchEvent, info: PanInfo) => {
      const far = info.offset.x;
      const fast = info.velocity.x;
      if (far < -SWIPE_DISTANCE || fast < -SWIPE_VELOCITY) {
        // Dragged left, so the next picture is being pulled into view — the
        // content follows the finger, which is the direction every gallery on a
        // phone has taught.
        step(1);
      } else if (far > SWIPE_DISTANCE || fast > SWIPE_VELOCITY) {
        step(-1);
      }
    },
    [step]
  );

  // Arrow keys and Escape. Registered on the window rather than on a focused
  // element: the viewer covers the page, and requiring a click inside it first
  // would make the keys work only after somebody had already used the mouse.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
      if (event.key === "ArrowRight") {
        step(1);
      }
      if (event.key === "ArrowLeft") {
        step(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, step]);

  const shown = items[index];
  const shownUrl = shown ? currentImageUrl(shown) : null;
  const url = shown ? currentImageUrl(shown) : null;

  return (
    <AnimatePresence>
      <motion.div
        animate={{ opacity: 1 }}
        className="frame-viewer"
        exit={{ opacity: 0 }}
        initial={{ opacity: 0 }}
        // Only the backdrop closes. A click that lands on the picture or the
        // chrome targets a descendant and is left alone.
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
      >
        <header className="frame-viewer__bar">
          <span className="frame-viewer__title">
            {name}
            {count > 1 ? (
              <span className="frame-viewer__count">
                {index + 1} / {count}
              </span>
            ) : null}
          </span>
          <span className="frame-viewer__actions">
            {/* The address bar already holds this, but somebody looking at a
                picture is not looking at the address bar. */}
            {onDownload || shownUrl ? (
              <button
                aria-label="Download this image"
                className="frame-viewer__button"
                onClick={() => {
                  if (onDownload) {
                    onDownload();
                    return;
                  }
                  if (shownUrl) {
                    void downloadImage(
                      shownUrl,
                      count > 1 ? `${name} ${index + 1}` : name
                    );
                  }
                }}
                title="Download"
                type="button"
              >
                <HugeiconsIcon icon={Download01Icon} size={16} />
              </button>
            ) : null}
            {link ? (
              <button
                aria-label="Copy this frame's link"
                className="frame-viewer__button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    toast.success("Frame link copied");
                  } catch {
                    toast.message(link);
                  }
                }}
                type="button"
              >
                <HugeiconsIcon icon={Link01Icon} size={16} />
              </button>
            ) : null}
            <button
              aria-label="Close"
              className="frame-viewer__button"
              onClick={onClose}
              type="button"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={18} />
            </button>
          </span>
        </header>

        <ViewerPicture
          alt={shown?.body ?? name}
          drag={count > 1}
          live={live}
          onDragEnd={onDragEnd}
          url={url}
        />

        {count > 1 ? (
          <>
            <button
              aria-label="Previous"
              className="frame-viewer__button frame-viewer__button--prev"
              onClick={() => step(-1)}
              type="button"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={22} />
            </button>
            <button
              aria-label="Next"
              className="frame-viewer__button frame-viewer__button--next"
              onClick={() => step(1)}
              type="button"
            >
              <HugeiconsIcon icon={ArrowRight01Icon} size={22} />
            </button>
          </>
        ) : null}
      </motion.div>
    </AnimatePresence>
  );
}
