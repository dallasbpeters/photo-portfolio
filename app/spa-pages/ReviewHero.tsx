import type { ReactNode } from "react";
import { Link } from "@/lib/nextRouterCompat";
import { hasMergeWriteup } from "../../config/brandMerge";
import { brandGuidePath } from "../../config/kitSlug";
import { authStorage } from "../../services/portfolioService";
import type { ReviewRecord } from "../../services/reviewService";
import { siteConfig } from "../../site";
import { formatDate } from "./ProposalAcceptance";
import { reviewAnchor } from "./ReviewSidebar";

const hostOf = (url: string): string => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

/**
 * The review's companion documents, in the header where they're found: the
 * brand merge writeup and the brand's design system on the docs site. The
 * sidebar box links the writeup too, but a reader looks at the top first.
 */
function ReviewHeaderLinks({
  review,
  hasApp,
}: {
  review: ReviewRecord;
  hasApp: boolean;
}) {
  const merge = hasMergeWriteup(review.doc.merge);
  const docs = review.designSystemUrl;
  const pageDesigns = review.doc.screens.filter((screen) => screen.pageDesign);
  // The guide is an admin page. A client who follows the link meets the
  // admin sign-in, so only a signed-in admin is shown it.
  const brandGuide =
    review.brandKitId && review.brand && authStorage.getToken()
      ? brandGuidePath(review.brandKitId)
      : null;
  if (!(hasApp || merge || docs || brandGuide || pageDesigns.length > 0)) {
    return null;
  }
  return (
    <nav aria-label="With this review" className="review-page__hero-links">
      {hasApp ? (
        <a className="review-page__hero-link" href="#interactive-app">
          Interactive app ↓
        </a>
      ) : null}
      {merge ? (
        <Link
          className="review-page__hero-link"
          to={`/review/${review.slug}/merge`}
        >
          Brand merge writeup →
        </Link>
      ) : null}
      {brandGuide ? (
        <Link className="review-page__hero-link" to={brandGuide}>
          Brand guide →
        </Link>
      ) : null}
      {pageDesigns.map((screen) => (
        <a
          className="review-page__hero-link"
          href={`#${reviewAnchor.screen(screen.id)}`}
          key={screen.id}
        >
          Page design: {screen.title || "Untitled"} ↓
        </a>
      ))}
      {docs ? (
        <a
          className="review-page__hero-link"
          href={docs}
          rel="noopener"
          target="_blank"
        >
          Design system docs ↗
        </a>
      ) : null}
    </nav>
  );
}

export function ReviewHero({
  review,
  ownerName,
  hasApp,
  screenCount,
  total,
  sourceUrl,
  intro,
}: {
  review: ReviewRecord;
  ownerName: string;
  hasApp: boolean;
  screenCount: number;
  total: number;
  sourceUrl?: string;
  intro: ReactNode;
}) {
  return (
    <header className="doc-band review-page__hero" id={reviewAnchor.overview}>
      <p className="review-page__kicker">
        Site review · {formatDate(review.updatedAt)} · {screenCount}{" "}
        {screenCount === 1 ? "screen" : "screens"} · {total}{" "}
        {total === 1 ? "note" : "notes"}
      </p>
      <h1 className="review-page__title">{review.title}</h1>
      {review.status === "draft" && (
        <p className="label review-page__draft">
          Draft — only visible to signed-in admins
        </p>
      )}
      <ReviewHeaderLinks hasApp={hasApp} review={review} />
      <div className="review-page__hero-foot">
        <div className="review-page__intro">{intro}</div>
        <dl className="review-page__parties">
          <div className="review-page__party">
            <dt>Prepared for</dt>
            <dd>
              {review.clientName || "—"}
              {review.brand ? `, ${review.brand.name}` : ""}
            </dd>
          </div>
          {sourceUrl ? (
            <div className="review-page__party">
              <dt>Site</dt>
              <dd>
                <a href={sourceUrl} rel="noreferrer" target="_blank">
                  {hostOf(sourceUrl)}
                </a>
              </dd>
            </div>
          ) : null}
          <div className="review-page__party">
            <dt>Reviewer</dt>
            <dd>
              {ownerName}, {siteConfig.domain}
            </dd>
          </div>
        </dl>
      </div>
    </header>
  );
}
