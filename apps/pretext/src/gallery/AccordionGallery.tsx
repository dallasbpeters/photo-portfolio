import { Accordion } from "../kit/Accordion";
import "./SurfaceGallery.css";

/** Accordion: open, closed, several items, and a disabled item. */
export function AccordionGallery() {
  return (
    <section
      aria-labelledby="accordion-gallery-title"
      className="surface-gallery"
    >
      <h2 className="surface-gallery__title" id="accordion-gallery-title">
        Accordion
      </h2>

      <ul className="surface-gallery__grid">
        <li className="surface-gallery__cell">
          <Accordion
            defaultValue={["details"]}
            items={[{ details: "Details", title: "Primary", value: "details" }]}
            variant="primary"
          />
          <span className="surface-gallery__label">
            variant="primary", open
          </span>
        </li>
        <li className="surface-gallery__cell">
          <Accordion
            items={[{ details: "Details", title: "Primary", value: "details" }]}
          />
          <span className="surface-gallery__label">closed</span>
        </li>
        <li className="surface-gallery__cell">
          <Accordion
            defaultValue={["ingestion"]}
            items={[
              {
                details: "Upload the trial documents.",
                title: "Data Ingestion",
                value: "ingestion",
              },
              {
                details: "Review the parsed results.",
                title: "Results & Findings",
                value: "results",
              },
              {
                details: "Available after results are approved.",
                disabled: true,
                title: "Evidence Screening",
                value: "evidence",
              },
            ]}
            multiple
          />
          <span className="surface-gallery__label">
            several items, multiple, one disabled
          </span>
        </li>
      </ul>
    </section>
  );
}
