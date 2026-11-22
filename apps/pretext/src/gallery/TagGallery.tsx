import { useState } from "react";
import { TAG_VARIANTS, Tag, TagToggle, tagLabel } from "../kit/Tag";
import "./StatusGallery.css";

/** Every Tag variant, plus Mark Reviewed as a working toggle. */
export function TagGallery() {
  const [reviewed, setReviewed] = useState(false);
  return (
    <section aria-labelledby="tag-gallery-title" className="status-gallery">
      <h2 className="status-gallery__title" id="tag-gallery-title">
        Tag
      </h2>

      <ul className="status-gallery__grid">
        {TAG_VARIANTS.map((variant) => (
          <li className="status-gallery__cell" key={variant}>
            <Tag variant={variant} />
            <span className="status-gallery__label">
              variant="{variant}" ({tagLabel(variant)})
            </span>
          </li>
        ))}
      </ul>

      <ul className="status-gallery__grid">
        <li className="status-gallery__cell">
          <TagToggle onPressedChange={setReviewed} pressed={reviewed} />
          <span className="status-gallery__label">
            TagToggle, {reviewed ? "pressed" : "not pressed"} (click it)
          </span>
        </li>
        <li className="status-gallery__cell">
          <TagToggle defaultPressed />
          <span className="status-gallery__label">
            TagToggle, defaultPressed
          </span>
        </li>
        <li className="status-gallery__cell">
          <TagToggle disabled />
          <span className="status-gallery__label">TagToggle, disabled</span>
        </li>
        <li className="status-gallery__cell">
          <Tag icon={null} variant="reviewed" />
          <span className="status-gallery__label">reviewed, icon=null</span>
        </li>
      </ul>
    </section>
  );
}
