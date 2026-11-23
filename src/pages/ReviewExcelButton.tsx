import { useState } from "react";
import {
  reviewExportName,
  reviewExportRows,
} from "../../config/reviewExport.js";
import type { ReviewRecord } from "../services/reviewService";
import { useFeedback } from "./ReviewFeedback";

/**
 * "Download Excel" beside the PDF: every numbered note as a row, with the
 * answers given on the page so far, for a team that tracks work in a
 * spreadsheet. Built in the browser, so it holds what this page shows.
 */
export function ReviewExcelButton({ review }: { review: ReviewRecord }) {
  const live = useFeedback();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const download = async () => {
    setBusy(true);
    setError(null);
    try {
      const { downloadBlob, reviewWorkbook } = await import(
        "../components/review/reviewWorkbook"
      );
      const rows = reviewExportRows({
        decisions: live?.decisions ?? review.decisions,
        doc: review.doc,
        feedback: live?.feedback ?? review.feedback,
        pageUrl: `${window.location.origin}/review/${review.slug}`,
      });
      downloadBlob(await reviewWorkbook(rows), reviewExportName(review.title));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not make the file");
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="review-page__pdf-wrap">
      <button
        className="doc-shell__action review-page__pdf"
        disabled={busy}
        onClick={() => void download()}
        type="button"
      >
        {busy ? "Preparing file…" : "Download Excel"}
      </button>
      {error ? (
        <span className="review-page__pdf-error" role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}
