import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

/** A US Letter sheet's width in CSS pixels: 8.5in at 96 to the inch. */
const SHEET_WIDTH = 816;

/**
 * Scales a sheet down to the width it is given, never up: on a phone the
 * whole sheet shows, and on a wide screen it stays its real size. Printing
 * puts it back to full size (ResumeView.css).
 */
export function ResumeFit({
  children,
  zoom = 1,
}: {
  children: ReactNode;
  /** The editor's zoom on top of the fit. */
  zoom?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);

  useEffect(() => {
    const el = box.current;
    if (!el) {
      return;
    }
    const measure = () => setFit(Math.min(1, el.clientWidth / SHEET_WIDTH));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="resume-fit" ref={box}>
      <div
        className="resume-fit__sheet"
        style={{ "--resume-zoom": fit * zoom } as CSSProperties}
      >
        {children}
      </div>
    </div>
  );
}
