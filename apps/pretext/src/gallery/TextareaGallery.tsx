import { TEXTAREA_VARIANTS, Textarea } from "../kit/Textarea";
import "./FormGallery.css";

/** Every Textarea variant, plus labelled, described, invalid and disabled states. */
export function TextareaGallery() {
  return (
    <section aria-labelledby="textarea-gallery-title" className="form-gallery">
      <h2 className="form-gallery__title" id="textarea-gallery-title">
        Text area
      </h2>

      <ul className="form-gallery__grid">
        {TEXTAREA_VARIANTS.map((variant) => (
          <li className="form-gallery__cell" key={variant}>
            <Textarea label="Message" variant={variant} />
            <span className="form-gallery__label">variant="{variant}"</span>
          </li>
        ))}
        <li className="form-gallery__cell">
          <Textarea
            description="Reviewers see this note beside the manuscript."
            label="Note to reviewers"
            showLabel
          />
          <span className="form-gallery__label">showLabel + description</span>
        </li>
        <li className="form-gallery__cell">
          <Textarea
            error="Add a summary before sending."
            label="Summary"
            showLabel
          />
          <span className="form-gallery__label">error</span>
        </li>
        <li className="form-gallery__cell">
          <Textarea
            defaultValue="Locked while the stage is running."
            disabled
            label="Locked note"
            showLabel
          />
          <span className="form-gallery__label">disabled</span>
        </li>
      </ul>
    </section>
  );
}
