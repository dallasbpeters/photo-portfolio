import {
  type KeyboardEvent,
  type PointerEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { SideValues } from "../../../config/clientBrand";

/**
 * Drag the parts of a card or letterhead on its preview: the logo, the name,
 * the job title, the contact lines, the letter. A part is moved by its
 * `print<Part>X` and `print<Part>Y` settings (printBlocks.ts), a percent of
 * the page across and down, the same ones the Move sliders set.
 *
 * The preview is a picture, so where each part is comes from the same
 * drawing laid unseen over it: each moved part is a group named for it.
 */

const LABELS: Record<string, string> = {
  Contact: "contact lines",
  Letter: "letter",
  Logo: "logo",
  Name: "name",
  Tagline: "tagline",
  Title: "job title",
};

/** As far as the sliders let a part go. */
const LIMIT = 80;

interface Box {
  block: string;
  h: number;
  w: number;
  x: number;
  y: number;
}

interface Frame {
  h: number;
  w: number;
  x: number;
  y: number;
}

const numberOf = (value: unknown): number => {
  const n = Number(value);
  return value === "" ||
    value === null ||
    value === undefined ||
    !Number.isFinite(n)
    ? 0
    : n;
};

/** A setting kept to the sliders' range and their half-percent steps. */
const settle = (n: number): number =>
  Math.max(-LIMIT, Math.min(LIMIT, Math.round(n * 2) / 2));

/** Where each named part is, in the overlay's own pixels. */
const boxesIn = (host: HTMLElement): Box[] => {
  const origin = host.getBoundingClientRect();
  const byBlock = new Map<string, Box>();
  for (const group of host.querySelectorAll<SVGGElement>("g[data-block]")) {
    const block = group.dataset.block ?? "";
    const r = group.getBoundingClientRect();
    if (!(block && r.width > 0 && r.height > 0)) {
      continue;
    }
    const box = {
      block,
      h: r.height,
      w: r.width,
      x: r.left - origin.left,
      y: r.top - origin.top,
    };
    // A part drawn in two places is one box round both.
    const was = byBlock.get(block);
    if (was) {
      const x = Math.min(was.x, box.x);
      const y = Math.min(was.y, box.y);
      byBlock.set(block, {
        block,
        h: Math.max(was.y + was.h, box.y + box.h) - y,
        w: Math.max(was.x + was.w, box.x + box.w) - x,
        x,
        y,
      });
    } else {
      byBlock.set(block, box);
    }
  }
  // The biggest first, so a part inside another is drawn over it, to grab.
  return [...byBlock.values()].sort((a, b) => b.w * b.h - a.w * a.h);
};

export function StationeryDrag({
  onChange,
  svg,
  values,
}: {
  onChange: (key: string, value: number) => void;
  /** The side drawn, as the preview has it. */
  svg: string;
  values: SideValues;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<Frame | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [held, setHeld] = useState<string | null>(null);
  const drag = useRef<{
    block: string;
    startX: number;
    startY: number;
    x: number;
    y: number;
  } | null>(null);

  // Sits exactly over the preview's picture, as the window changes.
  useLayoutEffect(() => {
    const sheet = layer.current?.parentElement;
    const picture = sheet?.querySelector("img, canvas");
    if (!(sheet && picture)) {
      return;
    }
    const place = () => {
      const s = sheet.getBoundingClientRect();
      const p = picture.getBoundingClientRect();
      setFrame({
        h: p.height,
        w: p.width,
        x: p.left - s.left,
        y: p.top - s.top,
      });
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(sheet);
    watch.observe(picture);
    return () => watch.disconnect();
  }, []);

  // The unseen drawing, at the picture's size, measured part by part.
  useLayoutEffect(() => {
    const host = ghost.current;
    if (!(host && frame)) {
      return;
    }
    host.innerHTML = svg;
    const drawn = host.querySelector("svg");
    if (drawn) {
      drawn.setAttribute("width", "100%");
      drawn.setAttribute("height", "100%");
      drawn.setAttribute("preserveAspectRatio", "none");
    }
    setBoxes(boxesIn(host));
  }, [svg, frame]);

  const move = (block: string, x: number, y: number) => {
    onChange(`print${block}X`, settle(x));
    onChange(`print${block}Y`, settle(y));
  };

  const start = (block: string) => (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      block,
      startX: e.clientX,
      startY: e.clientY,
      x: numberOf(values[`print${block}X`]),
      y: numberOf(values[`print${block}Y`]),
    };
    setHeld(block);
  };

  const follow = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!(d && frame)) {
      return;
    }
    move(
      d.block,
      d.x + ((e.clientX - d.startX) / frame.w) * 100,
      d.y + ((e.clientY - d.startY) / frame.h) * 100
    );
  };

  const stop = () => {
    drag.current = null;
    setHeld(null);
  };

  const nudge = (block: string) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 5 : 0.5;
    const by: Record<string, [number, number]> = {
      ArrowDown: [0, step],
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
    };
    const [dx, dy] = by[e.key] ?? [0, 0];
    if (!(dx || dy)) {
      return;
    }
    e.preventDefault();
    move(
      block,
      numberOf(values[`print${block}X`]) + dx,
      numberOf(values[`print${block}Y`]) + dy
    );
  };

  return (
    <div className="stationery-drag" ref={layer}>
      {frame ? (
        <div
          className="stationery-drag__frame"
          style={{
            height: frame.h,
            left: frame.x,
            top: frame.y,
            width: frame.w,
          }}
        >
          <div aria-hidden className="stationery-drag__ghost" ref={ghost} />
          {boxes.map((box) => (
            <button
              aria-label={`Move the ${LABELS[box.block] ?? box.block}. Drag it, or use the arrow keys. Double-click to put it back.`}
              className="stationery-drag__part"
              data-held={held === box.block || undefined}
              key={box.block}
              onDoubleClick={() => move(box.block, 0, 0)}
              onKeyDown={nudge(box.block)}
              onLostPointerCapture={stop}
              onPointerDown={start(box.block)}
              onPointerMove={follow}
              onPointerUp={stop}
              style={{ height: box.h, left: box.x, top: box.y, width: box.w }}
              title={`Drag the ${LABELS[box.block] ?? box.block}`}
              type="button"
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
