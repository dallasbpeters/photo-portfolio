import { ALERT_VARIANTS, Alert } from "../kit/Alert";
import { Button } from "../kit/Button";
import "./SurfaceGallery.css";

const COPY = {
  danger: ["Couldn't save", "Check your connection and try again."],
  info: ["Tip", "Click a yellow passage to confirm or reject a suggestion."],
  success: ["Saved", "Your changes are saved."],
  warning: ["Full text missing", "Add this paper's full text to review it."],
} as const;

/** Alert: every tone, with a title, body, action and dismiss. */
export function AlertGallery() {
  return (
    <ul className="surface-gallery__stack">
      {ALERT_VARIANTS.map((variant) => (
        <li key={variant}>
          <Alert
            action={
              variant === "warning" ? (
                <Button variant="ghost">Add full text</Button>
              ) : undefined
            }
            onDismiss={variant === "info" ? () => undefined : undefined}
            title={COPY[variant][0]}
            variant={variant}
          >
            {COPY[variant][1]}
          </Alert>
        </li>
      ))}
    </ul>
  );
}
