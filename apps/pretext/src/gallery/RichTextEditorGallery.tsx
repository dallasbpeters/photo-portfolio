import { useState } from "react";
import { RichTextEditor } from "../kit/RichTextEditor";
import "./FormGallery.css";

const SAMPLE =
  "<p>Median IC50 was <strong>41 nM</strong> in PIK3CA-mutant lines and 310 nM in wild-type lines.</p><ul><li>Synergy with fulvestrant in three of four lines</li><li>pAKT fell by more than 80% within two hours</li></ul>";

/** The manuscript's rich-text field: editing, empty, and read-only. */
export function RichTextEditorGallery() {
  const [value, setValue] = useState(SAMPLE);
  return (
    <section aria-labelledby="rich-text-gallery-title" className="form-gallery">
      <h2 className="form-gallery__title" id="rich-text-gallery-title">
        Rich text editor
      </h2>
      <ul className="form-gallery__grid">
        <li className="form-gallery__cell">
          <RichTextEditor
            description="Saved as HTML as you type."
            label="Results"
            onValueChange={setValue}
            showLabel
            value={value}
          />
          <span className="form-gallery__label">editable</span>
        </li>
        <li className="form-gallery__cell">
          <RichTextEditor
            label="Discussion"
            placeholder="Write the discussion…"
            showLabel
            value=""
          />
          <span className="form-gallery__label">empty + placeholder</span>
        </li>
        <li className="form-gallery__cell">
          <RichTextEditor editable={false} label="Results" value={value} />
          <span className="form-gallery__label">editable=false</span>
        </li>
      </ul>
    </section>
  );
}
