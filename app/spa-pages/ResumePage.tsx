import "./ResumePage.css";
import { useEffect, useState } from "react";
import { useParams } from "@/lib/nextRouterCompat";
import { ResumeFit } from "../../components/resume/ResumeFit";
import { ResumeView } from "../../components/resume/ResumeView";
import type { ResumeRecord } from "../../config/resumeRecord";
import { PAGE_RULE, ruleCss } from "../../config/resumeTheme";
import { resumesApi } from "../../services/resumeService";

/**
 * A resume at its own address: the sheet on a quiet desk, and one button to
 * take it away as a PDF. The PDF is this page, printed by the server, so the
 * two cannot drift apart.
 *
 * A draft resolves only while signed in, so it can be checked at its real
 * address before it is published.
 */

/**
 * The printed page's margins are the sheet's own top and bottom padding, on
 * every page and not only the first; its ground is the sheet's color.
 */
const printCss = (resume: ResumeRecord): string => {
  // A rule sets only some properties, so any one of these may be missing.
  const page: Partial<Record<string, string | number>> = ruleCss(
    resume.design.theme[PAGE_RULE]
  );
  const top = page.paddingTop ?? 0;
  const bottom = page.paddingBottom ?? 0;
  const ground = page.backgroundColor ?? "#ffffff";
  return `@page { size: letter; margin: ${top} 0 ${bottom}; } @media print { html, body { background: ${ground}; } }`;
};

export function ResumePage() {
  const { slug = "" } = useParams();
  const [resume, setResume] = useState<ResumeRecord | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">(
    "loading"
  );
  const [isPrinting, setIsPrinting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setState("loading");
    void (async () => {
      try {
        const record = await resumesApi.get(slug);
        if (!cancelled) {
          setResume(record);
          setState("ready");
        }
      } catch {
        if (!cancelled) {
          setState("missing");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (resume) {
      document.title = `${resume.content.name || resume.title} — Resume`;
    }
  }, [resume]);

  const download = async () => {
    setIsPrinting(true);
    setError("");
    try {
      await resumesApi.pdf(slug);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not make the PDF");
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <div className="resume-page">
      {state === "loading" ? (
        <p className="resume-page__note">Loading</p>
      ) : null}
      {state === "missing" ? (
        <div className="resume-page__missing">
          <h1 className="resume-page__missing-title">Resume not found</h1>
          <p className="resume-page__note">
            This address has no published resume.
          </p>
        </div>
      ) : null}
      {state === "ready" && resume ? (
        <>
          <style>{printCss(resume)}</style>
          <div className="resume-page__bar">
            {error ? <p className="resume-page__error">{error}</p> : null}
            <button
              className="resume-page__download"
              disabled={isPrinting}
              onClick={() => void download()}
              type="button"
            >
              {isPrinting ? "Making the PDF…" : "Download PDF"}
            </button>
          </div>
          <main className="resume-page__sheet">
            <ResumeFit>
              <ResumeView content={resume.content} design={resume.design} />
            </ResumeFit>
          </main>
        </>
      ) : null}
    </div>
  );
}
