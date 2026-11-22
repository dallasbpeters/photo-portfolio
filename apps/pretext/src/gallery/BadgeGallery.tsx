import { BADGE_VARIANTS, Badge, badgeLabel } from "../kit/Badge";
import "./StatusGallery.css";

/** Every Badge variant, with its icon, without it, and with custom text. */
export function BadgeGallery() {
  return (
    <section aria-labelledby="badge-gallery-title" className="status-gallery">
      <h2 className="status-gallery__title" id="badge-gallery-title">
        Badge
      </h2>

      <ul className="status-gallery__grid">
        {BADGE_VARIANTS.map((variant) => (
          <li className="status-gallery__cell" key={variant}>
            <Badge variant={variant} />
            <span className="status-gallery__label">
              variant="{variant}" ({badgeLabel(variant)})
            </span>
          </li>
        ))}
      </ul>

      <ul className="status-gallery__grid">
        <li className="status-gallery__cell">
          <Badge icon={null} variant="success" />
          <span className="status-gallery__label">success, icon=null</span>
        </li>
        <li className="status-gallery__cell">
          <Badge variant="warning">3 conflicts</Badge>
          <span className="status-gallery__label">warning, custom text</span>
        </li>
        <li className="status-gallery__cell">
          <Badge variant="active">Stage 2 of 5</Badge>
          <span className="status-gallery__label">active, custom text</span>
        </li>
      </ul>
    </section>
  );
}
