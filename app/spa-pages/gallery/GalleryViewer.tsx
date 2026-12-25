import { ChevronLeft, ChevronRight, Download, Heart, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { optimizedImageSrc } from "../../../components/OptimizedImage";
import type { GalleryItem } from "../../../config/gallery";
import { downloadUrl } from "../socialPack/PackCard";

/** How far a finger has to travel sideways to count as a swipe. */
const SWIPE_PX = 50;

/**
 * One photo at a time, as large as the window allows. Arrows, the arrow
 * keys and a swipe step through the gallery; Escape closes. The heart and
 * the download act on the photo in view.
 */
export function GalleryViewer({
  allowDownloads,
  index,
  items,
  onClose,
  onPick,
  onStep,
  picked,
}: {
  allowDownloads: boolean;
  index: number;
  items: GalleryItem[];
  onClose: () => void;
  onPick: (item: GalleryItem) => void;
  onStep: (next: number) => void;
  picked: (id: string) => boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);
  const item = items[index];
  const count = items.length;

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) {
      el.showModal();
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        onStep((index + 1) % count);
      } else if (e.key === "ArrowLeft") {
        onStep((index - 1 + count) % count);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, index, onStep]);

  if (!item) {
    return null;
  }
  const isPicked = picked(item.id);
  const label = item.title ?? item.alt ?? `Photo ${index + 1}`;
  return (
    <dialog
      aria-label={label}
      className="gallery-viewer"
      onClose={onClose}
      ref={dialog}
    >
      <header className="gallery-viewer__bar">
        <p className="gallery-viewer__where">
          {index + 1} of {count}
        </p>
        <button
          aria-pressed={isPicked}
          className="gallery-viewer__action"
          onClick={() => onPick(item)}
          type="button"
        >
          <Heart
            aria-hidden
            fill={isPicked ? "currentColor" : "none"}
            size={16}
          />
          {isPicked ? "Favorite" : "Add to favorites"}
        </button>
        {allowDownloads ? (
          <a
            className="gallery-viewer__action"
            download
            href={downloadUrl(item.url)}
          >
            <Download aria-hidden size={16} />
            Download
          </a>
        ) : null}
        <button
          aria-label="Close"
          className="gallery-viewer__action"
          onClick={() => dialog.current?.close()}
          type="button"
        >
          <X aria-hidden size={16} />
        </button>
      </header>
      <div
        className="gallery-viewer__stage"
        onTouchEnd={(e) => {
          const start = touchX.current;
          const end = e.changedTouches[0]?.clientX;
          touchX.current = null;
          if (start === null || end === undefined) {
            return;
          }
          if (end - start > SWIPE_PX) {
            onStep((index - 1 + count) % count);
          } else if (start - end > SWIPE_PX) {
            onStep((index + 1) % count);
          }
        }}
        onTouchStart={(e) => {
          touchX.current = e.touches[0]?.clientX ?? null;
        }}
      >
        <button
          aria-label="Previous photo"
          className="gallery-viewer__step"
          onClick={() => onStep((index - 1 + count) % count)}
          type="button"
        >
          <ChevronLeft aria-hidden size={20} />
        </button>
        {item.kind === "video" ? (
          <video
            className="gallery-viewer__picture"
            controls
            key={item.id}
            preload="metadata"
            src={item.url}
          >
            <track kind="captions" />
          </video>
        ) : (
          <img
            alt={item.alt ?? item.title ?? ""}
            className="gallery-viewer__picture"
            height={item.height ?? undefined}
            key={item.id}
            src={optimizedImageSrc(item.url, 2048, 85)}
            width={item.width ?? undefined}
          />
        )}
        <button
          aria-label="Next photo"
          className="gallery-viewer__step"
          onClick={() => onStep((index + 1) % count)}
          type="button"
        >
          <ChevronRight aria-hidden size={20} />
        </button>
      </div>
    </dialog>
  );
}
