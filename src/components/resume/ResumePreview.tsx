import "./ResumePreview.css";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { PAGE_SIZES, type ResumeDoc } from "../../../config/resumePage";
import { ResumeSheet } from "./ResumeSheet";

const PX_PER_INCH = 96;

/**
 * The sheet at the width of its pane, with a dashed line where each printed
 * page ends, so an overflow onto a second page is seen while editing rather
 * than in the PDF.
 */
export function ResumePreview({
  doc,
  onPages,
  variant = "editing",
}: {
  doc: ResumeDoc;
  onPages?: (pages: number) => void;
  /** Editing shows page breaks and stops links; public is the page alone. */
  variant?: "editing" | "public";
}) {
  const pane = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(0);
  const page = PAGE_SIZES[doc.page];
  const pageWidth = page.width * PX_PER_INCH;
  const pageHeight = page.height * PX_PER_INCH;

  useEffect(() => {
    const box = pane.current;
    const inner = sheet.current;
    if (!(box && inner)) {
      return;
    }
    const measure = () => {
      const pad = getComputedStyle(box);
      const room =
        box.clientWidth -
        Number.parseFloat(pad.paddingLeft) -
        Number.parseFloat(pad.paddingRight);
      setScale(Math.min(1, room / pageWidth));
      setHeight(inner.scrollHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [pageWidth]);

  const pages = Math.max(1, Math.ceil((height - 1) / pageHeight));

  useEffect(() => {
    onPages?.(pages);
  }, [pages, onPages]);

  const frame = {
    "--preview-height": `${height * scale}px`,
    "--preview-scale": scale,
    "--preview-width": `${pageWidth * scale}px`,
  } as CSSProperties;

  return (
    <div className={`resume-preview resume-preview--${variant}`} ref={pane}>
      <div className="resume-preview__frame" style={frame}>
        <div className="resume-preview__sheet" ref={sheet}>
          <ResumeSheet doc={doc} />
        </div>
        {variant === "public"
          ? null
          : Array.from({ length: pages - 1 }, (_, i) => i + 2).map((n) => (
              <span
                className="resume-preview__break"
                key={n}
                style={
                  {
                    "--break-at": `${(n - 1) * pageHeight * scale}px`,
                  } as CSSProperties
                }
              >
                Page {n}
              </span>
            ))}
      </div>
    </div>
  );
}
