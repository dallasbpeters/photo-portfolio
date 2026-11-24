import { DocumentIntro } from "../kit/DocumentIntro";
import { PROCESS_STEPS, ProcessSequence } from "../kit/ProcessSequence";
import "./FormGallery.css";
import "./ProcessSequenceGallery.css";

/**
 * The sign-in animation, playing and held on each of its steps, and the
 * longer intro that ends on the printed page, kept for a marketing page.
 */
export function ProcessSequenceGallery() {
  return (
    <section
      aria-labelledby="process-sequence-gallery-title"
      className="form-gallery"
    >
      <h2 className="form-gallery__title" id="process-sequence-gallery-title">
        Process sequence
      </h2>
      <ul className="form-gallery__grid">
        <li className="form-gallery__cell">
          <div className="process-gallery__frame">
            <ProcessSequence />
          </div>
          <span className="form-gallery__label">playing (default)</span>
        </li>
        {PROCESS_STEPS.map((s, i) => (
          <li className="form-gallery__cell" key={s}>
            <div className="process-gallery__frame">
              <ProcessSequence step={i} />
            </div>
            <span className="form-gallery__label">step={i}</span>
          </li>
        ))}
        <li className="form-gallery__cell">
          <DocumentIntro />
          <span className="form-gallery__label">
            DocumentIntro: ends on the printed page (marketing)
          </span>
        </li>
      </ul>
    </section>
  );
}
