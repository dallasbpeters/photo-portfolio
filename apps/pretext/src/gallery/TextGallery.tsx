import { TEXT_VARIANTS, Text } from "../kit/Text";
import "./FormGallery.css";

const SAMPLE = {
  body: "Body: the manuscript text as reviewers read it.",
  "body-serif": "Body Serif: quoted passages from the source study.",
  h1: "H1 · Clinical study workspace",
  h2: "H2 · Research stage",
  h3: "H3 · Inclusion criteria",
  h4: "H4 · Outcome measures",
  label: "Label",
  lead: "Lead: a short summary that opens a section.",
  "section-heading": "Section Heading",
  small: "Small: supporting detail, timestamps and counts.",
} as const;

/** Every Text variant, rendered as `span` so the gallery adds no headings to the page outline. */
export function TextGallery() {
  return (
    <section aria-labelledby="text-gallery-title" className="form-gallery">
      <h2 className="form-gallery__title" id="text-gallery-title">
        Text
      </h2>

      <ul className="form-gallery__stack">
        {TEXT_VARIANTS.map((variant) => (
          <li className="form-gallery__cell" key={variant}>
            <Text as="span" variant={variant}>
              {SAMPLE[variant]}
            </Text>
            <span className="form-gallery__label">variant="{variant}"</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
