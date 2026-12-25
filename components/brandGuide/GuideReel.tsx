import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { layoutCollage } from "./guideCollage";
import { ReelScrub } from "./ReelScrub";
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

/** The collage's height until the row is measured. */
const COLLAGE_HEIGHT = 560;

/** The row's height, measured, for laying out the collage at its size. */
const useHeight = (row: RefObject<HTMLElement | null>, on: boolean) => {
  const [height, setHeight] = useState(COLLAGE_HEIGHT);
  useEffect(() => {
    const el = row.current;
    if (!(on && el)) {
      return;
    }
    // Inside its padding: the pieces float clear of the strip's edges.
    const measure = () => {
      const style = getComputedStyle(el);
      const padding =
        Number.parseFloat(style.paddingTop) +
        Number.parseFloat(style.paddingBottom);
      setHeight(el.clientHeight - padding || COLLAGE_HEIGHT);
    };
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, [row, on]);
  return height;
};

/** How long a piece asked for is held before the row's own count wins. */
const ASKED_MS = 1200;

/** How far a press moves before it is a drag, not a click. */
const DRAG_PX = 4;

/**
 * The collage dragged sideways with a mouse, as Perplexity's is, under a
 * dot that follows the pointer. A press that moves is a drag and opens
 * nothing; a press that stays is a click. Touch and trackpads scroll as
 * they always do.
 */
const useDrag = (
  row: RefObject<HTMLElement | null>,
  dot: RefObject<HTMLElement | null>,
  on: boolean
) => {
  useEffect(() => {
    const el = row.current;
    if (!(on && el)) {
      return;
    }
    let press: { left: number; x: number } | null = null;
    let dragged = false;
    const showDot = (e: PointerEvent, shown: boolean) => {
      const d = dot.current;
      if (!d) {
        return;
      }
      d.style.left = `${e.clientX}px`;
      d.style.top = `${e.clientY}px`;
      const overButton = Boolean((e.target as Element).closest?.("button"));
      d.toggleAttribute("data-on", shown && !overButton);
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) {
        return;
      }
      if ((e.target as Element).closest?.("button")) {
        return;
      }
      press = { left: el.scrollLeft, x: e.clientX };
      dragged = false;
      dot.current?.setAttribute("data-down", "");
    };
    const move = (e: PointerEvent) => {
      showDot(e, true);
      if (!press) {
        return;
      }
      const dx = e.clientX - press.x;
      if (!dragged && Math.abs(dx) > DRAG_PX) {
        dragged = true;
        el.setAttribute("data-dragging", "");
        el.setPointerCapture?.(e.pointerId);
      }
      if (dragged) {
        el.scrollLeft = press.left - dx;
      }
    };
    const up = () => {
      press = null;
      el.removeAttribute("data-dragging");
      dot.current?.removeAttribute("data-down");
    };
    // A drag that ends on a piece is not a click on it.
    const click = (e: MouseEvent) => {
      if (dragged) {
        e.stopPropagation();
        e.preventDefault();
        dragged = false;
      }
    };
    const leave = (e: PointerEvent) => showDot(e, false);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("click", click, true);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("click", click, true);
    };
  }, [row, dot, on]);
};

const stillWanted = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/**
 * The collage at depth. Each piece is told how far its middle is from the
 * row's (--p), and drifts against the scroll by its depth (--z, in CSS), so
 * the deeper pieces lag and the row reads as layers. Each also rises into
 * place the first time it comes into view. Neither when motion is reduced.
 */
const useDepth = (
  row: RefObject<HTMLElement | null>,
  on: boolean,
  count: number
) => {
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new piece has to be watched and placed too
  useEffect(() => {
    const el = row.current;
    if (!(on && el) || stillWanted()) {
      return;
    }
    let frame = 0;
    const place = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      const middle = box.left + box.width / 2;
      for (const piece of el.querySelectorAll<HTMLElement>(
        "[data-reel-item]"
      )) {
        const r = piece.getBoundingClientRect();
        piece.style.setProperty(
          "--p",
          String(Math.round(r.left + r.width / 2 - middle))
        );
      }
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(place);
    };
    place();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-seen", "");
            seen.unobserve(entry.target);
          }
        }
      },
      { root: el, threshold: 0.15 }
    );
    el.setAttribute("data-moving", "");
    for (const piece of el.querySelectorAll("[data-reel-item]")) {
      seen.observe(piece);
    }
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      seen.disconnect();
    };
  }, [row, on, count]);
};

export function GuideReel({
  items,
  label,
  ratios,
  tail,
}: {
  items: ReelItem[];
  /**
   * Each piece's shape, width over height. Given, the row is a staggered
   * collage at depth (guideCollage.ts), as Perplexity's In-Use is; without
   * it, a plain row.
   */
  ratios?: number[];
  /** What the row is, for a screen reader. */
  label: string;
  /** Shown after the pieces and not counted: how to add another. */
  tail?: ReactNode;
}) {
  const track = useRef<HTMLElement>(null);
  const [at, setAt] = useState(0);
  const [large, setLarge] = useState<number | null>(null);
  const count = items.length;
  const height = useHeight(track, Boolean(ratios));
  const collage = ratios ? layoutCollage(ratios, height) : null;
  useDepth(track, Boolean(ratios), count);
  const dot = useRef<HTMLSpanElement>(null);
  useDrag(track, dot, Boolean(ratios));

  // The piece in view: the one whose left edge is nearest the row's, as Next
  // and the scroll snap both line a piece up. Its middle was used, and in the
  // collage, where pieces overlap, the first one's middle could stay past the
  // edge after Next had moved on, so the count kept saying 01.
  // The piece a step or the scrubber asked for, while the row moves there.
  const wanted = useRef<number | null>(null);
  const giveUp = useRef(0);
  const onScroll = useCallback(() => {
    const row = track.current;
    if (!row) {
      return;
    }
    const { left } = row.getBoundingClientRect();
    const pieces = [...row.querySelectorAll<HTMLElement>("[data-reel-item]")];
    let index = 0;
    let nearest = Number.POSITIVE_INFINITY;
    for (const [i, piece] of pieces.entries()) {
      const gap = Math.abs(piece.getBoundingClientRect().left - left);
      if (gap < nearest) {
        nearest = gap;
        index = i;
      }
    }
    // At the far end the last piece may never reach the left edge.
    const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2;
    // On the way to a piece asked for (a step, the scrubber), the pieces
    // passed are not "in view": the count holds what was asked for, and at
    // the far end it stays there rather than jumping to the last piece.
    const asked = wanted.current;
    if (asked !== null) {
      if (index === asked || end) {
        wanted.current = null;
        setAt(asked);
      }
      return;
    }
    setAt(end ? count - 1 : index);
  }, [count]);

  const go = (index: number) => {
    const row = track.current;
    const next = Math.min(count - 1, Math.max(0, index));
    const piece = row?.querySelectorAll<HTMLElement>("[data-reel-item]")[next];
    if (!(row && piece)) {
      return;
    }
    const edge = row.getBoundingClientRect().left;
    wanted.current = next;
    // Given up if it is never reached: a hand on the trackpad took over.
    window.clearTimeout(giveUp.current);
    giveUp.current = window.setTimeout(() => {
      wanted.current = null;
    }, ASKED_MS);
    row.scrollTo({
      // Straight there when motion is reduced, as the rest of the reel is.
      behavior: stillWanted() ? "auto" : "smooth",
      left: row.scrollLeft + piece.getBoundingClientRect().left - edge,
    });
    setAt(next);
  };

  const current = items[at];
  return (
    <div className="guide-reel">
      {/* A scrolling section takes focus by itself, and the arrow keys then scroll it. */}
      <section
        aria-label={label}
        className={
          collage
            ? "guide-reel__track guide-reel__track--collage"
            : "guide-reel__track"
        }
        onScroll={onScroll}
        ref={track}
      >
        <div
          className={collage ? "guide-reel__canvas" : "guide-reel__row"}
          style={collage ? { height, width: collage.width } : undefined}
        >
          {items.map((item, i) => {
            const place = collage?.pieces[i];
            return (
              <div
                className="guide-reel__item"
                data-reel-item=""
                key={item.id}
                style={
                  place
                    ? ({
                        "--z": place.z,
                        height: place.h,
                        left: place.x,
                        top: place.y,
                        width: place.w,
                      } as CSSProperties)
                    : { width: item.width }
                }
              >
                <div className="guide-reel__float">
                  {item.node}
                  <button
                    aria-label={`View larger: ${item.label}`}
                    className={
                      collage
                        ? "guide-reel__open"
                        : "guide-reel__open guide-reel__open--foot"
                    }
                    onClick={() => setLarge(i)}
                    type="button"
                  >
                    <Maximize2 aria-hidden size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        {tail ? <div className="guide-reel__tail">{tail}</div> : null}
        {collage ? (
          <span aria-hidden className="guide-reel__dot" ref={dot} />
        ) : null}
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
          <ReelScrub
            at={at}
            count={count}
            label={current?.label ?? ""}
            onGo={go}
          />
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
  // Which way the last step went, so the next piece slides in from that side.
  const was = useRef(index);
  const dir = index >= was.current ? 1 : -1;
  useEffect(() => {
    was.current = index;
  }, [index]);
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
      <div
        className="guide-reel-large__piece"
        key={item.id}
        style={{ "--step-dir": dir } as CSSProperties}
      >
        {item.node}
      </div>
      {items.length > 1 ? (
        <>
          <button
            aria-label="Previous image"
            className="guide-reel-large__step guide-reel-large__step--back"
            onClick={() => onStep(index - 1)}
            type="button"
          >
            <ChevronLeft aria-hidden size={18} />
          </button>
          <button
            aria-label="Next image"
            className="guide-reel-large__step guide-reel-large__step--on"
            onClick={() => onStep(index + 1)}
            type="button"
          >
            <ChevronRight aria-hidden size={18} />
          </button>
        </>
      ) : null}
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
