import { useState } from "react";
import { Dialog } from "../kit/Dialog";
import "./SurfaceGallery.css";

/** Dialog: opened from a trigger, and controlled from outside. */
export function DialogGallery() {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState("Nothing chosen yet.");
  return (
    <section aria-labelledby="dialog-gallery-title" className="surface-gallery">
      <h2 className="surface-gallery__title" id="dialog-gallery-title">
        Dialog
      </h2>

      <ul className="surface-gallery__grid">
        <li className="surface-gallery__cell surface-gallery__cell--start">
          <Dialog
            description="Supporting details and a clear next step."
            onCancel={() => setLast("Cancelled")}
            onConfirm={() => setLast("Confirmed")}
            title="Dialog"
            trigger={<button type="button">Open dialog</button>}
            variant="default"
          />
          <span className="surface-gallery__label">
            variant="default", with trigger
          </span>
        </li>
        <li className="surface-gallery__cell surface-gallery__cell--start">
          <button onClick={() => setOpen(true)} type="button">
            Open controlled dialog
          </button>
          <Dialog
            confirmLabel="Delete"
            description="This removes the manuscript draft. It cannot be undone."
            onConfirm={() => setLast("Deleted")}
            onOpenChange={setOpen}
            open={open}
            title="Delete draft?"
          />
          <span className="surface-gallery__label">
            controlled, custom labels
          </span>
        </li>
      </ul>
      <p aria-live="polite" className="surface-gallery__note">
        Last action: {last}
      </p>
    </section>
  );
}
