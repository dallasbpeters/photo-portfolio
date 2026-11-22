import Tick02Icon from "@hugeicons-pro/core-stroke-sharp/Tick02Icon";
import { useEffect, useState } from "react";
import { Button } from "../kit/Button";
import { Dialog } from "../kit/Dialog";
import { Glyph } from "./Glyph";
import "./IngestionProcessingDialog.css";

const STEP_INTERVAL_MS = 620;

const PROCESSING_STEPS = [
  "Preparing uploaded files",
  "Saving study context",
  "Distilling study context",
  "Loading parsed results",
  "Categorizing uploaded tables",
] as const;

export function IngestionProcessingDialog({
  onContinue,
  onOpenChange,
  open,
}: {
  onContinue: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  const [completed, setCompleted] = useState(0);

  useEffect(() => {
    if (!open) {
      setCompleted(0);
      return;
    }
    if (completed >= PROCESSING_STEPS.length) {
      return;
    }
    const timer = window.setTimeout(
      () => setCompleted((current) => current + 1),
      STEP_INTERVAL_MS
    );
    return () => window.clearTimeout(timer);
  }, [completed, open]);

  const ready = completed === PROCESSING_STEPS.length;
  const currentStep = PROCESSING_STEPS[completed];
  const title = ready
    ? "Results & Findings is ready"
    : "Preparing Results & Findings";
  const description = ready
    ? "Your parsed results, source figures, and study context are ready for review."
    : "Pretext is organizing the uploaded study materials for review.";

  return (
    <Dialog
      className="processing-dialog"
      description={description}
      footer={
        <Button disabled={!ready} onClick={onContinue}>
          Continue to Results &amp; Findings
        </Button>
      }
      onOpenChange={onOpenChange}
      open={open}
      showActions={false}
      showCloseButton
      title={
        <span className="processing-dialog__title">
          <span
            className="processing-dialog__hero-icon"
            data-ready={ready || undefined}
          >
            {ready ? (
              <Glyph icon={Tick02Icon} />
            ) : (
              <span className="processing-dialog__spinner" />
            )}
          </span>
          <span>{title}</span>
        </span>
      }
    >
      <div aria-live="polite" className="processing-dialog__status">
        {ready ? "Processing complete." : `Processing: ${currentStep}.`}
      </div>
      <p className="processing-dialog__callout">
        You can now review results, adjust categories, manage figures, and
        generate or add findings.
      </p>
      <ol className="processing-dialog__steps">
        {PROCESSING_STEPS.map((step, index) => {
          const done = index < completed;
          const active = index === completed && !ready;
          return (
            <li
              className="processing-dialog__step"
              data-active={active || undefined}
              data-complete={done || undefined}
              key={step}
            >
              <span className="processing-dialog__step-icon">
                {done ? <Glyph icon={Tick02Icon} /> : null}
                {active ? (
                  <span className="processing-dialog__spinner" />
                ) : null}
              </span>
              <span>
                <strong>{step}</strong>
                {step === "Categorizing uploaded tables" && done ? (
                  <small>Uploaded tables were already organized.</small>
                ) : null}
              </span>
            </li>
          );
        })}
      </ol>
    </Dialog>
  );
}
