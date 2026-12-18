import "./ResumeBackdrop.css";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import {
  type ResumeBackdrop as Backdrop,
  pictureOf,
} from "../../../config/resumeBackdrop";
import type { StudioValues } from "../../boards/studio/types";

/** Sizes are rounded to this, so a pixel of reflow doesn't redraw the picture. */
const STEP = 16;

const roundUp = (value: number) =>
  Math.max(STEP, Math.ceil(value / STEP) * STEP);

/** The box this backdrop fills, in CSS pixels, as it is laid out. */
function useBoxSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ h: number; w: number } | null>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box) {
      return;
    }
    const measure = () => {
      const next = {
        h: roundUp(box.offsetHeight),
        w: roundUp(box.offsetWidth),
      };
      setSize((last) =>
        last && last.h === next.h && last.w === next.w ? last : next
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return { ref, size };
}

/**
 * The Studio picture drawn at the box's size, as an SVG data address. The
 * Studio's tools load only when a resume has a picture, so a plain resume's
 * page doesn't carry them.
 */
function useStudioPicture(
  picture: string,
  size: { h: number; w: number } | null,
  palette: string[]
): { settled: boolean; src: string } {
  const [drawn, setDrawn] = useState({ key: "", src: "" });
  const colors = palette.join();
  const pick = pictureOf(picture);
  const key = pick && size ? `${picture}|${size.w}x${size.h}|${colors}` : "";
  useEffect(() => {
    const picked = pictureOf(picture);
    if (!(picked && size)) {
      return;
    }
    let live = true;
    const done = (src: string) => {
      if (live) {
        setDrawn({ key: `${picture}|${size.w}x${size.h}|${colors}`, src });
      }
    };
    import("../../boards/studio/layouts/renderPicked")
      .then(({ renderPicked }) => {
        const svg = renderPicked(
          picked.tool,
          picked.values as StudioValues,
          size,
          {
            brand: null,
            brandPalette: colors.split(","),
            self: "",
          }
        );
        done(
          svg
            ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
            : ""
        );
      })
      .catch(() => done(""));
    return () => {
      live = false;
    };
  }, [picture, size, colors]);
  if (!pick) {
    return { settled: true, src: "" };
  }
  // The last picture stays up while the next is drawn, so a slider doesn't flash.
  return { settled: drawn.key === key && key !== "", src: drawn.src };
}

function Art({
  backdrop,
  picture,
  size,
}: {
  backdrop: Backdrop;
  picture: string;
  size: { h: number; w: number } | null;
}) {
  return (
    <>
      {picture && size ? (
        <img
          alt=""
          className="cv-backdrop__picture"
          height={size.h}
          src={picture}
          width={size.w}
        />
      ) : null}
      {backdrop.glows.length > 0 ? (
        <div className="cv-backdrop__glows">
          {backdrop.glows.map((glow) => (
            <span
              className="cv-backdrop__glow"
              key={glow.id}
              style={
                {
                  "--cv-glow-color": glow.color,
                  "--cv-glow-opacity": glow.opacity / 100,
                  "--cv-glow-size": `${glow.size}%`,
                  "--cv-glow-x": `${glow.x}%`,
                  "--cv-glow-y": `${glow.y}%`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      ) : null}
    </>
  );
}

/**
 * What a resume is drawn over, filling the box it is placed in (the page, the
 * header or the side column): a Studio picture, blurred glows of color, and a
 * gradient blur that grows toward one edge, with paper washed over it.
 *
 * The gradient blur is a second, blurred copy of the art, masked to fade in
 * toward the edge. A filter prints where a backdrop filter may not, so the
 * PDF keeps it. Drawn only when there is something to draw (hasBackdrop).
 */
export function ResumeBackdrop({
  backdrop,
  palette,
}: {
  backdrop: Backdrop;
  /** The resume's colors, for a Studio picture with none of its own. */
  palette: string[];
}) {
  const { ref, size } = useBoxSize();
  const { settled, src: picture } = useStudioPicture(
    backdrop.picture,
    size,
    palette
  );
  const { edge } = backdrop;
  const fading = edge !== "none";
  return (
    <div
      aria-hidden="true"
      className={`cv-backdrop cv-backdrop--edge-${edge}`}
      data-ready={settled}
      ref={ref}
      style={
        {
          "--cv-backdrop-blur": `${backdrop.blur}pt`,
          "--cv-backdrop-edge-blur": `${backdrop.edgeBlur}pt`,
          "--cv-backdrop-picture": backdrop.pictureOpacity / 100,
          "--cv-backdrop-reach": `${backdrop.edgeReach}%`,
          "--cv-backdrop-wash": `${backdrop.wash}%`,
        } as CSSProperties
      }
    >
      <div className="cv-backdrop__art">
        <Art backdrop={backdrop} picture={picture} size={size} />
      </div>
      {fading && backdrop.edgeBlur > 0 ? (
        <div className="cv-backdrop__art cv-backdrop__art--blurred">
          <Art backdrop={backdrop} picture={picture} size={size} />
        </div>
      ) : null}
      {fading && backdrop.wash > 0 ? (
        <div className="cv-backdrop__wash" />
      ) : null}
    </div>
  );
}
