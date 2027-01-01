import { type ReactNode, useRef } from "react";

interface Box {
  height: number;
  width: number;
  x: number;
  y: number;
}

/** Movement under this many pixels is a click, not a drag. */
const DRAG_PX = 3;

const at100 = (n: number, of: number) => `${(n / of) * 100}%`;

/**
 * A layer's hotspot on a design being filled in: a click picks it, and
 * with `onMove` a drag moves it (in canvas units, `done` on the release).
 * Picked, it shows its corners and its `menu`.
 */
export function DeckSpot({
  frame,
  label,
  layer,
  menu,
  on,
  onMove,
  onPick,
}: {
  frame: Box;
  label: string;
  layer: Box;
  menu: ReactNode;
  on: boolean;
  onMove?: (dx: number, dy: number, done: boolean) => void;
  onPick: () => void;
}) {
  const drag = useRef<{ moved: boolean; x: number; y: number } | null>(null);
  const top = (layer.y - frame.y) / frame.height;
  const units = (el: HTMLElement) => {
    const sheet = el.closest(".deck-fill__canvas");
    const width = sheet?.getBoundingClientRect().width ?? frame.width;
    return frame.width / width;
  };
  return (
    <div
      className={on ? "deck-fill__spot deck-fill__spot--on" : "deck-fill__spot"}
      style={{
        height: at100(layer.height, frame.height),
        left: at100(layer.x - frame.x, frame.width),
        top: at100(layer.y - frame.y, frame.height),
        width: at100(layer.width, frame.width),
      }}
    >
      <button
        aria-label={`Change ${label}`}
        className={
          onMove ? "deck-fill__hit deck-fill__hit--move" : "deck-fill__hit"
        }
        onClick={(e) => {
          // A drag ends in a click too: only a press that stayed put picks.
          if (e.detail === 0 || !drag.current?.moved) {
            onPick();
          }
          drag.current = null;
        }}
        onPointerDown={(e) => {
          if (!onMove) {
            return;
          }
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { moved: false, x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          const start = drag.current;
          if (!(start && onMove)) {
            return;
          }
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (!start.moved && Math.hypot(dx, dy) < DRAG_PX) {
            return;
          }
          start.moved = true;
          const k = units(e.currentTarget);
          onMove(dx * k, dy * k, false);
        }}
        onPointerUp={(e) => {
          const start = drag.current;
          if (start?.moved && onMove) {
            const k = units(e.currentTarget);
            onMove((e.clientX - start.x) * k, (e.clientY - start.y) * k, true);
          }
        }}
        title={label}
        type="button"
      />
      {on ? (
        <>
          <span className="deck-fill__handle deck-fill__handle--nw" />
          <span className="deck-fill__handle deck-fill__handle--ne" />
          <span className="deck-fill__handle deck-fill__handle--se" />
          <span className="deck-fill__handle deck-fill__handle--sw" />
          <div
            aria-label={label}
            className={
              top < 0.18
                ? "deck-fill__menu deck-fill__menu--below"
                : "deck-fill__menu"
            }
            role="toolbar"
          >
            {menu}
          </div>
        </>
      ) : null}
    </div>
  );
}
