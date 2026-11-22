import { useState } from "react";
import { UPLOAD_VARIANTS, Upload } from "../kit/Upload";
import "./FormGallery.css";

/** Every Upload variant, plus multiple, filtered, hinted and disabled states. */
export function UploadGallery() {
  const [count, setCount] = useState(0);

  return (
    <section aria-labelledby="upload-gallery-title" className="form-gallery">
      <h2 className="form-gallery__title" id="upload-gallery-title">
        Upload
      </h2>

      <ul className="form-gallery__grid">
        {UPLOAD_VARIANTS.map((variant) => (
          <li className="form-gallery__cell" key={variant}>
            <Upload variant={variant} />
            <span className="form-gallery__label">
              variant="{variant}", single file
            </span>
          </li>
        ))}
        <li className="form-gallery__cell">
          <Upload
            accept=".docx,.pdf"
            hint="DOCX or text-only PDF · up to 50 MB"
            label="Choose manuscripts"
            multiple
            onFilesSelected={(files) => setCount((n) => n + files.length)}
          >
            Click to upload or drag and drop
          </Upload>
          <span className="form-gallery__label">
            multiple, accept=".docx,.pdf", hint · {count} received
          </span>
        </li>
        <li className="form-gallery__cell">
          <Upload disabled hint="Uploads close when the stage is locked.">
            Upload Files
          </Upload>
          <span className="form-gallery__label">disabled</span>
        </li>
      </ul>
    </section>
  );
}
