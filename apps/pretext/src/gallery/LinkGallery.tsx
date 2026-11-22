import { Link } from "../kit/Link";
import "./ButtonGallery.css";

/** Both Link variants, each on the surface it is drawn for. */
export function LinkGallery() {
  return (
    <section aria-labelledby="link-gallery-title" className="button-gallery">
      <h2 className="button-gallery__title" id="link-gallery-title">
        Link
      </h2>

      <ul className="button-gallery__grid">
        <li className="button-gallery__cell">
          <Link href="#manual">Read the user manual</Link>
          <span className="button-gallery__label">variant="default"</span>
        </li>
        <li className="button-gallery__cell button-gallery__cell--dark">
          <Link href="#manual" variant="on-dark">
            Read the user manual
          </Link>
          <span className="button-gallery__label">variant="on-dark"</span>
        </li>
        <li className="button-gallery__cell">
          <Link href="https://example.com" target="_blank">
            Opens in a new tab
          </Link>
          <span className="button-gallery__label">target="_blank"</span>
        </li>
      </ul>
    </section>
  );
}
