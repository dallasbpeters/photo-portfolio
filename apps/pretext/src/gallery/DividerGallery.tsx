import { Divider } from "../kit/Divider";
import "./StatusGallery.css";

/** Divider horizontal and vertical. */
export function DividerGallery() {
  return (
    <section aria-labelledby="divider-gallery-title" className="status-gallery">
      <h2 className="status-gallery__title" id="divider-gallery-title">
        Divider
      </h2>

      <ul className="status-gallery__stack">
        <li className="status-gallery__cell status-gallery__cell--wide">
          <Divider />
          <span className="status-gallery__label">
            variant="divider", horizontal
          </span>
        </li>
        <li className="status-gallery__cell">
          <div className="status-gallery__row">
            <span>Screening</span>
            <Divider orientation="vertical" />
            <span>Extraction</span>
            <Divider orientation="vertical" />
            <span>Synthesis</span>
          </div>
          <span className="status-gallery__label">orientation="vertical"</span>
        </li>
      </ul>
    </section>
  );
}
