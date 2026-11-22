import { Navbar } from "../kit/Navbar";
import "./SurfaceGallery.css";

const AVATAR =
  "https://ik.imagekit.io/dtunrco/yy5Rr074J_Kjn0J-Znr1ixWJPXHFgMplhimgCAxcSpA.jpg";

/** Navbar: the kit layout, initials fallback, and logo only. */
export function NavbarGallery() {
  return (
    <section aria-labelledby="navbar-gallery-title" className="surface-gallery">
      <h2 className="surface-gallery__title" id="navbar-gallery-title">
        Navbar
      </h2>

      <ul className="surface-gallery__stack">
        <li className="surface-gallery__cell">
          <Navbar
            aria-label="Kit example"
            avatarSrc={AVATAR}
            links={[
              { current: true, href: "#kit", label: "Product" },
              { href: "#kit", label: "Pricing" },
              { href: "#kit", label: "About" },
            ]}
            onManualClick={() => undefined}
            userName="User Name"
            variant="primary"
          />
          <span className="surface-gallery__label">variant="primary"</span>
        </li>
        <li className="surface-gallery__cell">
          <Navbar
            aria-label="Initials example"
            onManualClick={() => undefined}
            userName="Dallas Peters"
          />
          <span className="surface-gallery__label">
            initials avatar, no links
          </span>
        </li>
        <li className="surface-gallery__cell">
          <Navbar aria-label="Logo only example" />
          <span className="surface-gallery__label">logo only</span>
        </li>
      </ul>
    </section>
  );
}
