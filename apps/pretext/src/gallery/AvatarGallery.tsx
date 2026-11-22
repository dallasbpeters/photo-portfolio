import { Avatar } from "../kit/Avatar";
import "./StatusGallery.css";

/** Avatar with a photo, with initials, with a broken image, and empty. */
export function AvatarGallery() {
  return (
    <section aria-labelledby="avatar-gallery-title" className="status-gallery">
      <h2 className="status-gallery__title" id="avatar-gallery-title">
        Avatar
      </h2>

      <ul className="status-gallery__grid">
        <li className="status-gallery__cell">
          <Avatar
            alt="Workspace user"
            initials="DP"
            src="/brand/workspace-avatar.jpg"
          />
          <span className="status-gallery__label">
            variant="primary", photo
          </span>
        </li>
        <li className="status-gallery__cell">
          <Avatar alt="Dana Price" initials="DP" />
          <span className="status-gallery__label">initials</span>
        </li>
        <li className="status-gallery__cell">
          <Avatar alt="Sam Ortiz" initials="SO" src="/brand/missing.jpg" />
          <span className="status-gallery__label">image fails, falls back</span>
        </li>
        <li className="status-gallery__cell">
          <Avatar />
          <span className="status-gallery__label">no name, no image</span>
        </li>
      </ul>
    </section>
  );
}
