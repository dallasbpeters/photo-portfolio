import { PROCESS_STEPS, ProcessSequence } from "../kit/ProcessSequence";
import "./FormGallery.css";

/** The sign-in animation, playing, and held on each of its four steps. */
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
          <ProcessSequence />
          <span className="form-gallery__label">playing (default)</span>
        </li>
        {PROCESS_STEPS.map((s, i) => (
          <li className="form-gallery__cell" key={s.label}>
            <ProcessSequence step={i} />
            <span className="form-gallery__label">step={i}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
