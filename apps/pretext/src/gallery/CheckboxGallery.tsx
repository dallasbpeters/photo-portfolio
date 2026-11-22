import { useState } from "react";
import { CHECKBOX_VARIANTS, Checkbox } from "../kit/Checkbox";
import "./FormGallery.css";

const SOURCES = ["PubMed", "Embase", "Cochrane"] as const;

/** Every Checkbox variant, plus checked, unchecked, mixed and disabled states. */
export function CheckboxGallery() {
  const [selected, setSelected] = useState<string[]>(["PubMed"]);
  const allChecked = selected.length === SOURCES.length;
  const someChecked = selected.length > 0 && !allChecked;

  const toggle = (source: string, checked: boolean) => {
    setSelected((current) =>
      checked ? [...current, source] : current.filter((item) => item !== source)
    );
  };

  return (
    <section aria-labelledby="checkbox-gallery-title" className="form-gallery">
      <h2 className="form-gallery__title" id="checkbox-gallery-title">
        Checkbox
      </h2>

      <ul className="form-gallery__grid">
        {CHECKBOX_VARIANTS.map((variant) => (
          <li className="form-gallery__cell" key={variant}>
            <Checkbox defaultChecked variant={variant}>
              Primary
            </Checkbox>
            <span className="form-gallery__label">
              variant="{variant}", checked
            </span>
          </li>
        ))}
        <li className="form-gallery__cell">
          <Checkbox>Include preprints</Checkbox>
          <span className="form-gallery__label">unchecked</span>
        </li>
        <li className="form-gallery__cell">
          <Checkbox defaultChecked disabled>
            Locked by template
          </Checkbox>
          <span className="form-gallery__label">disabled, checked</span>
        </li>
        <li className="form-gallery__cell">
          <Checkbox disabled>Not available</Checkbox>
          <span className="form-gallery__label">disabled</span>
        </li>
      </ul>

      <div className="form-gallery__cell">
        <Checkbox
          checked={allChecked}
          indeterminate={someChecked}
          onCheckedChange={(checked) =>
            setSelected(checked ? [...SOURCES] : [])
          }
        >
          All sources
        </Checkbox>
        <ul className="form-gallery__stack">
          {SOURCES.map((source) => (
            <li key={source}>
              <Checkbox
                checked={selected.includes(source)}
                onCheckedChange={(checked) => toggle(source, checked)}
              >
                {source}
              </Checkbox>
            </li>
          ))}
        </ul>
        <span className="form-gallery__label">
          indeterminate parent, controlled children
        </span>
      </div>
    </section>
  );
}
