import { Skeleton } from "../kit/Skeleton";
import "./StatusGallery.css";

/** Skeleton at its default line height and at a few placeholder shapes. */
export function SkeletonGallery() {
  return (
    <section
      aria-labelledby="skeleton-gallery-title"
      className="status-gallery"
    >
      <h2 className="status-gallery__title" id="skeleton-gallery-title">
        Skeleton
      </h2>

      <ul className="status-gallery__stack">
        <li className="status-gallery__cell status-gallery__cell--wide">
          <Skeleton />
          <span className="status-gallery__label">
            variant="primary", default (one line)
          </span>
        </li>
        <li className="status-gallery__cell status-gallery__cell--wide">
          <Skeleton width="60%" />
          <span className="status-gallery__label">width 60%</span>
        </li>
        <li className="status-gallery__cell">
          <Skeleton height={120} width={240} />
          <span className="status-gallery__label">240 × 120 block</span>
        </li>
        <li
          aria-busy="true"
          className="status-gallery__cell status-gallery__cell--wide"
        >
          <Skeleton width="90%" />
          <Skeleton width="75%" />
          <Skeleton width="40%" />
          <span className="status-gallery__label">
            paragraph, in an aria-busy region
          </span>
        </li>
      </ul>
    </section>
  );
}
