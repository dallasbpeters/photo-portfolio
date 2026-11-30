import { type KeyboardEvent, type PointerEvent, useRef } from "react";

/**
 * The reel's ticks as one control, as Perplexity's brand hub has it: a
 * tick for each piece across the full width, the one in view taller and in
 * the accent color. Press anywhere on it, or drag along it, to move through
 * the pieces; from the keyboard it is a slider (arrows, Home, End).
 */

/** The piece a point along the strip stands for. */
export const pieceAt = (x: number, width: number, count: number): number => {
  if (count <= 1 || width <= 0) {
    return 0;
  }
  const share = Math.min(1, Math.max(0, x / width));
  return Math.round(share * (count - 1));
};

/** The piece a key moves to, or null for a key the strip ignores. */
export const pieceAfterKey = (
  key: string,
  at: number,
  count: number
): number | null => {
  const last = Math.max(0, count - 1);
  const moves: Record<string, number> = {
    ArrowDown: at - 1,
    ArrowLeft: at - 1,
    ArrowRight: at + 1,
    ArrowUp: at + 1,
    End: last,
    Home: 0,
    PageDown: at - 5,
    PageUp: at + 5,
  };
  const to = moves[key];
  return to === undefined ? null : Math.min(last, Math.max(0, to));
};

export function ReelScrub({
  at,
  count,
  label,
  onGo,
}: {
  at: number;
  count: number;
  /** What the slider is read out as: the piece in view, by name. */
  label: string;
  onGo: (index: number) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);

  const goTo = (clientX: number) => {
    const el = strip.current;
    if (!el) {
      return;
    }
    const box = el.getBoundingClientRect();
    const next = pieceAt(clientX - box.left, box.width, count);
    if (next !== at) {
      onGo(next);
    }
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    goTo(e.clientX);
  };
  // The capture set on pointer down is the drag: the browser releases it on
  // pointer up or cancel, so a move while it is held is a move mid-drag.
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const target: HTMLDivElement = e.currentTarget;
    const dragging: boolean = target.hasPointerCapture(e.pointerId);
    if (dragging) {
      goTo(e.clientX);
    }
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = pieceAfterKey(e.key, at, count);
    if (next !== null) {
      e.preventDefault();
      onGo(next);
    }
  };

  return (
    <div
      aria-label="Position along the reel"
      aria-valuemax={count}
      aria-valuemin={1}
      aria-valuenow={at + 1}
      aria-valuetext={`${at + 1} of ${count}: ${label}`}
      className="guide-reel__scrub"
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      ref={strip}
      role="slider"
      tabIndex={0}
    >
      {Array.from({ length: count }, (_, i) => (
        <i
          aria-hidden="true"
          className="guide-reel__tick"
          data-current={i === at || undefined}
          // biome-ignore lint/suspicious/noArrayIndexKey: one tick per place, in order
          key={i}
        />
      ))}
    </div>
  );
}
