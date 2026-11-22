import { useState } from "react";
import { SELECT_VARIANTS, Select } from "../kit/Select";
import "./FormGallery.css";

const VIEWS = ["Overview", "Settings", "Activity"];

const STAGES = [
  { label: "Ingestion", value: "ingestion" },
  { label: "Research", value: "research" },
  { label: "Study design", value: "study" },
  { disabled: true, label: "Publication (locked)", value: "publication" },
];

/** Every Select variant, plus placeholder, controlled, labelled and disabled states. */
export function SelectGallery() {
  const [stage, setStage] = useState("research");

  return (
    <section aria-labelledby="select-gallery-title" className="form-gallery">
      <h2 className="form-gallery__title" id="select-gallery-title">
        Select
      </h2>

      <ul className="form-gallery__grid">
        {SELECT_VARIANTS.map((variant) => (
          <li className="form-gallery__cell" key={variant}>
            <Select
              label="View"
              options={VIEWS}
              placeholder="Primary"
              variant={variant}
            />
            <span className="form-gallery__label">
              variant="{variant}", placeholder
            </span>
          </li>
        ))}
        <li className="form-gallery__cell">
          <Select
            label="Stage"
            onValueChange={setStage}
            options={STAGES}
            showLabel
            value={stage}
          />
          <span className="form-gallery__label">
            showLabel, controlled: "{stage}", one option disabled
          </span>
        </li>
        <li className="form-gallery__cell">
          <Select
            defaultValue="Settings"
            label="Default view"
            options={VIEWS}
          />
          <span className="form-gallery__label">defaultValue</span>
        </li>
        <li className="form-gallery__cell">
          <Select
            defaultValue="Overview"
            disabled
            label="Locked view"
            options={VIEWS}
          />
          <span className="form-gallery__label">disabled</span>
        </li>
      </ul>
    </section>
  );
}
