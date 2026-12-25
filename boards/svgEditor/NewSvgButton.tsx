import { HugeiconsIcon } from "@hugeicons/react";
import PenTool03Icon from "@hugeicons-pro/core-stroke-standard/PenTool03Icon";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { clampSide, SVG_SIZES } from "./newSvg";
import "./NewSvgButton.css";

/**
 * "New SVG" on the board's insert rail: a size to start from, or one typed
 * in, and the editor opens on an empty drawing of that size.
 */
export function NewSvgButton({
  onCreate,
}: {
  onCreate: (width: number, height: number) => void;
}) {
  // Where the panel opens: beside the button, measured on the page, since
  // the rail scrolls and would clip anything inside it.
  const [open, setOpen] = useState<{ left: number; top: number } | null>(null);
  const [width, setWidth] = useState("1080");
  const [height, setHeight] = useState("1080");
  const ref = useRef<HTMLSpanElement>(null);

  // Closes on Escape or a click anywhere else.
  useEffect(() => {
    if (!open) {
      return;
    }
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) {
        setOpen(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(null);
      }
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const create = (w: number, h: number) => {
    setOpen(null);
    onCreate(clampSide(w), clampSide(h));
  };

  return (
    <span className="new-svg" ref={ref}>
      <Tooltip content="New SVG" side="right">
        <Button
          aria-expanded={open !== null}
          aria-label="New SVG"
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            setOpen((was) =>
              was
                ? null
                : {
                    left: box.right + 8,
                    top: Math.min(box.top, window.innerHeight - 380),
                  }
            );
          }}
          stacked
          type="button"
          variant="noborder"
        >
          <HugeiconsIcon aria-hidden icon={PenTool03Icon} size={14} />
        </Button>
      </Tooltip>
      {open ? (
        <div
          aria-label="New SVG size"
          className="new-svg__panel"
          role="dialog"
          style={open}
        >
          <p className="new-svg__heading">New SVG</p>
          <div className="new-svg__sizes">
            {SVG_SIZES.map((size) => (
              <button
                className="new-svg__size"
                key={size.label}
                onClick={() => create(size.width, size.height)}
                type="button"
              >
                <span>{size.label}</span>
                <span className="new-svg__dims">
                  {size.width} × {size.height}
                </span>
              </button>
            ))}
          </div>
          <form
            className="new-svg__custom"
            onSubmit={(e) => {
              e.preventDefault();
              create(Number(width), Number(height));
            }}
          >
            <label className="new-svg__field">
              <span>W</span>
              <input
                inputMode="numeric"
                onChange={(e) => setWidth(e.target.value)}
                value={width}
              />
            </label>
            <label className="new-svg__field">
              <span>H</span>
              <input
                inputMode="numeric"
                onChange={(e) => setHeight(e.target.value)}
                value={height}
              />
            </label>
            <Button size="sm" type="submit">
              Create
            </Button>
          </form>
        </div>
      ) : null}
    </span>
  );
}
