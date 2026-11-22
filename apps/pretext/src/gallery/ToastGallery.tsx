import { Toast, ToastProvider, useToast } from "../kit/Toast";
import "./SurfaceGallery.css";

function ToastTriggers() {
  const { toast } = useToast();
  return (
    <div className="surface-gallery__row">
      <button onClick={() => toast("Manuscript saved")} type="button">
        Show toast
      </button>
      <button
        onClick={() =>
          toast("Evidence removed", {
            actionLabel: "Undo",
            onAction: () => toast("Evidence restored"),
          })
        }
        type="button"
      >
        Show toast with Undo
      </button>
      <button
        onClick={() => toast("Upload failed. Try again.", { timeout: 0 })}
        type="button"
      >
        Show sticky toast
      </button>
    </div>
  );
}

/** Toast: the static look, and live toasts from useToast(). */
export function ToastGallery() {
  return (
    <section aria-labelledby="toast-gallery-title" className="surface-gallery">
      <h2 className="surface-gallery__title" id="toast-gallery-title">
        Toast
      </h2>

      <ul className="surface-gallery__stack">
        <li className="surface-gallery__cell surface-gallery__cell--start">
          <Toast variant="primary">Primary</Toast>
          <span className="surface-gallery__label">variant="primary"</span>
        </li>
        <li className="surface-gallery__cell surface-gallery__cell--start">
          <Toast
            actionLabel="Undo"
            onAction={() => undefined}
            onClose={() => undefined}
          >
            Primary
          </Toast>
          <span className="surface-gallery__label">with action and close</span>
        </li>
        <li className="surface-gallery__cell surface-gallery__cell--start">
          <ToastProvider>
            <ToastTriggers />
          </ToastProvider>
          <span className="surface-gallery__label">
            ToastProvider + useToast()
          </span>
        </li>
      </ul>
    </section>
  );
}
