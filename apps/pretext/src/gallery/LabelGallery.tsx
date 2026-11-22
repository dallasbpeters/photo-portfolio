import { Label } from "../kit/Label";
import "./StatusGallery.css";

/** Label on its own, tied to a field, and marked required. */
export function LabelGallery() {
  return (
    <section aria-labelledby="label-gallery-title" className="status-gallery">
      <h2 className="status-gallery__title" id="label-gallery-title">
        Label
      </h2>

      <ul className="status-gallery__grid">
        <li className="status-gallery__cell">
          <Label />
          <span className="status-gallery__label">
            variant="label", default text
          </span>
        </li>
        <li className="status-gallery__cell">
          <div className="status-gallery__field">
            <Label htmlFor="label-gallery-title-field">Study title</Label>
            <input
              className="status-gallery__input"
              id="label-gallery-title-field"
              type="text"
            />
          </div>
          <span className="status-gallery__label">htmlFor a text field</span>
        </li>
        <li className="status-gallery__cell">
          <div className="status-gallery__field">
            <Label htmlFor="label-gallery-email-field" required>
              Email
            </Label>
            <input
              className="status-gallery__input"
              id="label-gallery-email-field"
              required
              type="email"
            />
          </div>
          <span className="status-gallery__label">required</span>
        </li>
      </ul>
    </section>
  );
}
