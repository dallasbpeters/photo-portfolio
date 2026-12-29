import { useEffect, useRef, useState } from "react";
import { frameName } from "../../config/frameInventory";
import { holders } from "../../config/frameMembership";
import type { BoardItem } from "../../types";
import { frameKind } from "../geometry/organizeBoard";
import type { CanvasViewport } from "../hooks/useCanvasViewport";
import { requestFocus } from "./focusRequest";
import "./BoardMap.css";

/**
 * The whole board, small: every frame as a named box, and the part of the
 * board on screen now. Press a box to be taken there. Frames of one kind
 * light up together when one of them is pointed at.
 */

const WIDTH = 240;
const HEIGHT = 160;
const PAD = 8;

interface Box {
  height: number;
  width: number;
  x: number;
  y: number;
}

const NUMBER_AT_END = /\s*\d+$/;

const styleOf = (b: Box) => ({
  height: b.height,
  left: b.x,
  top: b.y,
  width: b.width,
});

const boundsOf = (boxes: readonly Box[]): Box => {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    x,
    y,
  };
};

/** The part of the board the screen shows, in canvas units. */
const onScreen = (
  view: CanvasViewport,
  host: HTMLElement | null
): Box | null => {
  const rect = host?.getBoundingClientRect();
  if (!rect) {
    return null;
  }
  const { scale, tx, ty } = view.viewport;
  return {
    height: rect.height / scale,
    width: rect.width / scale,
    x: -tx / scale,
    y: -ty / scale,
  };
};

export function BoardMap({
  items,
  selectedId,
  view,
}: {
  items: BoardItem[];
  selectedId: string | null;
  view: CanvasViewport;
}) {
  const ref = useRef<HTMLElement>(null);
  const [kind, setKind] = useState<string | null>(null);
  // The screen's box needs the map in the page: drawn once more after it is.
  const [, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const held = holders(items);
  const tops = items.filter((item) => !held.get(item.id));
  const frames = tops.filter((item) => item.kind === "frame");
  if (tops.length === 0) {
    return null;
  }
  const all = boundsOf(tops);
  const scale = Math.min(
    (WIDTH - PAD * 2) / all.width,
    (HEIGHT - PAD * 2) / all.height
  );
  const at = (b: Box) => ({
    height: Math.max(b.height * scale, 2),
    width: Math.max(b.width * scale, 2),
    x: PAD + (b.x - all.x) * scale,
    y: PAD + (b.y - all.y) * scale,
  });
  // The board's container: the map sits in it, with the rest of the chrome.
  const screen = onScreen(
    view,
    ref.current?.closest(".canvas-chrome")?.parentElement ?? null
  );
  const seen = new Set<string>();
  const labels = frames.flatMap((frame) => {
    const k = frameKind(frame);
    if (seen.has(k)) {
      return [];
    }
    seen.add(k);
    return [{ frame, kind: k }];
  });
  return (
    <nav aria-label="Map of the board" className="board-map" ref={ref}>
      <div className="board-map__plan" style={{ height: HEIGHT, width: WIDTH }}>
        {tops
          .filter((item) => item.kind !== "frame")
          .map((item) => (
            <span
              className="board-map__loose"
              key={item.id}
              style={styleOf(at(item))}
            />
          ))}
        {frames.map((frame) => {
          const k = frameKind(frame);
          return (
            <button
              aria-label={frameName(frame)}
              className="board-map__frame"
              data-kind-on={kind === k || undefined}
              data-selected={frame.id === selectedId || undefined}
              key={frame.id}
              onClick={() => requestFocus(frame)}
              onPointerEnter={() => setKind(k)}
              onPointerLeave={() => setKind(null)}
              style={styleOf(at(frame))}
              title={frameName(frame)}
              type="button"
            />
          );
        })}
        {screen ? (
          <span className="board-map__screen" style={styleOf(at(screen))} />
        ) : null}
      </div>
      <ul className="board-map__kinds">
        {labels.map(({ frame, kind: k }) => (
          <li key={k}>
            <button
              className="board-map__kind"
              data-on={kind === k || undefined}
              onClick={() =>
                requestFocus(boundsOf(frames.filter((f) => frameKind(f) === k)))
              }
              onPointerEnter={() => setKind(k)}
              onPointerLeave={() => setKind(null)}
              type="button"
            >
              {frameName(frame).replace(NUMBER_AT_END, "") || k}
              <span className="board-map__count">
                {frames.filter((f) => frameKind(f) === k).length}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
