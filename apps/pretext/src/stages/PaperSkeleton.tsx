import { useEffect, useState } from "react";
import "./PaperSkeleton.css";

/** How long the papers take to arrive, as they would from the server. */
const LOAD_MS = 450;

/**
 * True for a moment after the papers are asked for. Loading shows a
 * skeleton, so an empty state never flashes before the papers arrive.
 */
export function usePapersLoading() {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), LOAD_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return loading;
}

/** The paper list while it loads: three grey rows. */
export function PaperListSkeleton() {
  return (
    <ul aria-busy="true" aria-label="Loading papers" className="paper-skeleton">
      {[0, 1, 2].map((n) => (
        <li className="paper-skeleton__row" key={n}>
          <span className="paper-skeleton__bar" />
          <span className="paper-skeleton__bar paper-skeleton__bar--short" />
        </li>
      ))}
    </ul>
  );
}

/** The reader while the paper loads: a title and a few lines of text. */
export function ReaderSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading the paper"
      className="paper-skeleton paper-skeleton--reader"
      role="status"
    >
      <span className="paper-skeleton__bar paper-skeleton__bar--title" />
      {[0, 1, 2, 3, 4].map((n) => (
        <span className="paper-skeleton__bar" key={n} />
      ))}
      <span className="paper-skeleton__bar paper-skeleton__bar--short" />
    </div>
  );
}
