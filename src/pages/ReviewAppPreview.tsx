import "./ReviewAppPreview.css";
import type { CSSProperties } from "react";
import {
  DEFAULT_REVIEW_APP_TITLE,
  type ReviewApp,
} from "../../config/reviewApp.js";

/** What the framed app may do: run, keep its session, submit, open tabs. */
const APP_SANDBOX = "allow-scripts allow-same-origin allow-forms allow-popups";

/**
 * The live app itself, framed: no heading of its own, so the review page
 * and the editor can each put it under theirs.
 */
export function ReviewAppFrame({ app }: { app: ReviewApp }) {
  const style = app.height
    ? ({ "--review-app-height": `${app.height}px` } as CSSProperties)
    : undefined;
  return (
    <iframe
      className="review-app__frame"
      loading="lazy"
      referrerPolicy="no-referrer"
      sandbox={APP_SANDBOX}
      src={app.url}
      style={style}
      title={app.title || DEFAULT_REVIEW_APP_TITLE}
    />
  );
}

/** A link that opens the app on its own, outside the frame. */
export function ReviewAppLink({ url }: { url: string }) {
  return (
    <a
      className="review-page__hero-link"
      href={url}
      rel="noopener noreferrer"
      target="_blank"
    >
      Open in a new tab ↗
    </a>
  );
}

/** The app as a band of the review page, under the hero. */
export function ReviewAppPreview({ app }: { app: ReviewApp }) {
  return (
    <section
      aria-labelledby="interactive-app-title"
      className="doc-band review-app"
      id="interactive-app"
    >
      <div className="review-app__heading">
        <h2 id="interactive-app-title">{DEFAULT_REVIEW_APP_TITLE}</h2>
        <ReviewAppLink url={app.url} />
      </div>
      <ReviewAppFrame app={app} />
    </section>
  );
}
