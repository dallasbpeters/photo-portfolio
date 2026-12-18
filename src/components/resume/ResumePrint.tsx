import "./ResumePrint.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PAGE_SIZES, type ResumeDoc } from "../../../config/resumePage";
import { resolveResumeStyle } from "../../../config/resumeThemes";
import { ResumeSheet } from "./ResumeSheet";

const PX_PER_INCH = 96;

/**
 * The paper's margins. A one-page resume prints edge to edge, so a band or a
 * side column's fill reaches the paper's edge. A longer one gives every page
 * after the first a top margin, and every page a bottom one, so text never
 * runs into the edge where a page breaks.
 */
const pageRule = (doc: ResumeDoc, multi: boolean): string => {
  const page = PAGE_SIZES[doc.page];
  const { margin } = resolveResumeStyle(doc);
  return multi
    ? `@page { size: ${page.css}; margin: ${margin}in 0; }
@page :first { margin-top: 0; }`
    : `@page { size: ${page.css}; margin: 0; }`;
};

/**
 * Prints one resume and nothing else.
 *
 * The sheet is copied into the document body only while printing, and the
 * print stylesheet hides every other child of the body, so the admin, the
 * site's chrome and the designer's scaling never reach the paper. The browser's
 * own dialog then saves it as a PDF with real, selectable text and live links.
 */
export function useResumePrint(doc: ResumeDoc) {
  const [phase, setPhase] = useState<"idle" | "measuring" | "printing">("idle");
  const [multi, setMulti] = useState(false);
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (phase !== "measuring") {
      return;
    }
    let cancelled = false;
    void document.fonts.ready.then(() => {
      requestAnimationFrame(() => {
        if (cancelled) {
          return;
        }
        const sheet =
          holder.current?.querySelector<HTMLElement>(".resume-sheet");
        const pageHeight = PAGE_SIZES[doc.page].height * PX_PER_INCH;
        // A pixel of slack: rounding must not push a full page onto two.
        setMulti((sheet?.scrollHeight ?? 0) > pageHeight + 1);
        setPhase("printing");
      });
    });
    return () => {
      cancelled = true;
    };
  }, [phase, doc.page]);

  useEffect(() => {
    if (phase !== "printing") {
      return;
    }
    const done = () => setPhase("idle");
    window.addEventListener("afterprint", done);
    const frame = requestAnimationFrame(() => window.print());
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("afterprint", done);
    };
  }, [phase]);

  const print = useCallback(() => setPhase("measuring"), []);

  const copy =
    phase === "idle"
      ? null
      : createPortal(
          <div
            className={`resume-print ${multi ? "resume-print--multi" : ""}`}
            ref={holder}
          >
            <style>{pageRule(doc, multi)}</style>
            <ResumeSheet doc={doc} />
          </div>,
          document.body
        );

  return { copy, print, printing: phase !== "idle" };
}
