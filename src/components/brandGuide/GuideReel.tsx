import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import "./GuideReel.css";

/**
 * A row of the brand's pieces that runs off the side of the page, moved
 * through sideways, as Perplexity's brand hub shows its In-Use: a trackpad,
 * Shift and the wheel, the arrow keys, the two buttons or the ticks under
 * it. The counter and the caption say which piece is in view. Any piece
 * opens larger. In print it lays out as a plain grid.
 */

export interface ReelItem {
  /** Said under the row while this piece is in view. */
  caption?: ReactNode;
  id: string;
  /** Read out for "View larger". */
  label: string;
  node: ReactNode;
  /** Its own width (CSS), when its shape is not its picture's. */
  width?: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function GuideReel({
  items,
  label,
  tail,
}: {
  items: ReelItem[];
  /** What the row is, for a screen reader. */
  label: string;
  /** Shown after the pieces and not counted: how to add another. */
  tail?: ReactNode;
}) {
  const track = useRef<HTMLElement>(null);
  const [at, setAt] = useState(0);
  const [large, setLarge] = useState<number | null>(null);
  const count = items.length;

  // The piece in view: the first whose middle is past the row's left edge.
  const onScroll = useCallback(() => {
    const row = track.current;
    if (!row) {
      return;
    }
    const { left } = row.getBoundingClientRect();
    const pieces = [...row.querySelectorAll<HTMLElement>("[data-reel-item]")];
    const index = pieces.findIndex((piece) => {
      const r = piece.getBoundingClientRect();
      return r.left + r.width / 2 > left;
    });
    // At the far end the last piece may never reach the left edge.
    const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2;
    setAt(end ? count - 1 : Math.max(0, index));
  }, [count]);

  const go = (index: number) => {
    const row = track.current;
    const next = Math.min(count - 1, Math.max(0, index));
    const piece = row?.querySelectorAll<HTMLElement>("[data-reel-item]")[next];
    if (!(row && piece)) {
      return;
    }
    row.scrollTo({
      behavior: "smooth",
      left: piece.offsetLeft - row.offsetLeft,
    });
    setAt(next);
  };

  const current = items[at];
  return (
    <div className="guide-reel">
      {/* A scrolling section takes focus by itself, and the arrow keys then scroll it. */}
      <section
        aria-label={label}
        className="guide-reel__track"
        onScroll={onScroll}
        ref={track}
      >
        {items.map((item, i) => (
          <div
            className="guide-reel__item"
            data-reel-item=""
            key={item.id}
            style={item.width ? { width: item.width } : undefined}
          >
            {item.node}
            <button
              aria-label={`View larger: ${item.label}`}
              className="guide-reel__open"
              onClick={() => setLarge(i)}
              type="button"
            >
              <Maximize2 aria-hidden size={14} />
            </button>
          </div>
        ))}
        {tail ? <div className="guide-reel__tail">{tail}</div> : null}
      </section>
      {count > 0 ? (
        <div className="guide-reel__bar">
          <p className="guide-reel__count">
            {pad(at + 1)} / {pad(count)}
          </p>
          <p className="guide-reel__caption">{current?.caption}</p>
          <div className="guide-reel__steps">
            <button
              aria-label="Previous"
              className="guide-reel__step"
              disabled={at === 0}
              onClick={() => go(at - 1)}
              type="button"
            >
              <ChevronLeft aria-hidden size={16} />
            </button>
            <button
              aria-label="Next"
              className="guide-reel__step"
              disabled={at >= count - 1}
              onClick={() => go(at + 1)}
              type="button"
            >
              <ChevronRight aria-hidden size={16} />
            </button>
          </div>
          <div className="guide-reel__ticks">
            {items.map((item, i) => (
              <button
                aria-current={i === at}
                aria-label={`Go to ${i + 1}: ${item.label}`}
                className="guide-reel__tick"
                key={item.id}
                onClick={() => go(i)}
                type="button"
              />
            ))}
          </div>
        </div>
      ) : null}
      {large === null ? null : (
        <ReelLarge
          index={large}
          items={items}
          onClose={() => setLarge(null)}
          onStep={(next) => setLarge((next + count) % count)}
        />
      )}
    </div>
  );
}

/** One piece over the page, large; Escape or the backdrop closes it. */
function ReelLarge({
  index,
  items,
  onClose,
  onStep,
}: {
  index: number;
  items: ReelItem[];
  onClose: () => void;
  onStep: (index: number) => void;
}) {
  const item = items[index];
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowRight") {
        onStep(index + 1);
      } else if (e.key === "ArrowLeft") {
        onStep(index - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, onClose, onStep]);
  if (!item) {
    return null;
  }
  // In place, not in a portal: it keeps the guide's colors and type.
  return (
    <div
      aria-label={item.label}
      aria-modal
      className="guide-reel-large"
      role="dialog"
    >
      <button
        aria-label="Close"
        className="guide-reel-large__backdrop"
        onClick={onClose}
        type="button"
      />
      <div className="guide-reel-large__piece">{item.node}</div>
      <p className="guide-reel-large__caption">
        {item.caption}
        <span className="guide-reel-large__count">
          {pad(index + 1)} / {pad(items.length)}
        </span>
      </p>
      <button
        aria-label="Close"
        className="guide-reel-large__close"
        onClick={onClose}
        type="button"
      >
        <X aria-hidden size={18} />
      </button>
    </div>
  );
}
