import { Progress } from "../kit/Progress";
import "./StatusGallery.css";

/** Progress at several values, without its label row, and indeterminate. */
export function ProgressGallery() {
  return (
    <section
      aria-labelledby="progress-gallery-title"
      className="status-gallery"
    >
      <h2 className="status-gallery__title" id="progress-gallery-title">
        Progress
      </h2>

      <ul className="status-gallery__stack">
        <li className="status-gallery__cell status-gallery__cell--wide">
          <Progress label="Primary" value={60} />
          <span className="status-gallery__label">variant="primary", 60</span>
        </li>
        <li className="status-gallery__cell status-gallery__cell--wide">
          <Progress label="Screening" value={0} />
          <span className="status-gallery__label">value 0</span>
        </li>
        <li className="status-gallery__cell status-gallery__cell--wide">
          <Progress label="Extraction" value={100} />
          <span className="status-gallery__label">value 100</span>
        </li>
        <li className="status-gallery__cell status-gallery__cell--wide">
          <Progress
            count={{ format: "of" }}
            label="Articles"
            max={240}
            value={84}
          />
          <span className="status-gallery__label">max 240, valueText</span>
        </li>
        <li className="status-gallery__cell status-gallery__cell--wide">
          <Progress hideLabel label="Upload" value={35} />
          <span className="status-gallery__label">hideLabel</span>
        </li>
        <li className="status-gallery__cell status-gallery__cell--wide">
          <Progress label="Preparing" />
          <span className="status-gallery__label">
            no value (indeterminate)
          </span>
        </li>
      </ul>
    </section>
  );
}
