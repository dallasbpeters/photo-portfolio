import { useState } from "react";
import { Button } from "../kit/Button";
import { Checkbox } from "../kit/Checkbox";
import { Dialog } from "../kit/Dialog";
import { Text } from "../kit/Text";
import { ArticleText } from "./ArticleText";
import type { PaperPassage } from "./paperReview";

/**
 * Link a passage to findings: one dialog for selected text, a whole section,
 * a suggestion to confirm, or a linked passage to change. The ticks are the
 * links; confirming applies them.
 */
export function LinkDialog({
  findings,
  linkedTo,
  onClose,
  onReject,
  onSave,
  passage,
  suggestedFor = [],
}: {
  findings: { id: string; label: string }[];
  /** Findings the passage is linked to now. */
  linkedTo: string[];
  onClose: () => void;
  /** Only for a suggestion: drop it. */
  onReject?: () => void;
  onSave: (findingIds: string[]) => void;
  passage: PaperPassage;
  /** Findings the scan matched it to; ticked to begin with. */
  suggestedFor?: string[];
}) {
  const [ticked, setTicked] = useState<string[]>(() =>
    linkedTo.length ? linkedTo : suggestedFor
  );
  const changed =
    ticked.length !== linkedTo.length ||
    ticked.some((id) => !linkedTo.includes(id));
  let confirm = "Confirm link";
  if (linkedTo.length) {
    confirm = ticked.length ? "Save links" : "Unlink passage";
  }
  const close = () => onClose();
  return (
    <Dialog
      className="link-dialog"
      footer={
        <div className="link-dialog__actions">
          {onReject ? (
            <Button
              onClick={() => {
                onReject();
                close();
              }}
              variant="no-border-danger"
            >
              Reject suggestion
            </Button>
          ) : null}
          <Button onClick={close} variant="ghost">
            Cancel
          </Button>
          <Button
            disabled={!changed}
            onClick={() => {
              onSave(ticked);
              close();
            }}
          >
            {confirm}
          </Button>
        </div>
      }
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
      open
      title={onReject ? "Suggested passage" : "Link to a finding"}
    >
      <div className="link-dialog__body">
        <Text variant="label">{passage.heading}</Text>
        <blockquote
          className="link-dialog__quote"
          data-kind={onReject ? "suggested" : "linked"}
        >
          <Text as="p" variant="body-serif">
            <ArticleText text={passage.text} />
          </Text>
        </blockquote>
        <fieldset className="link-dialog__findings">
          <legend>
            <Text as="span" variant="label">
              Findings this passage bears on
            </Text>
          </legend>
          {findings.map((f) => (
            <Checkbox
              checked={ticked.includes(f.id)}
              key={f.id}
              onCheckedChange={(on) =>
                setTicked((was) =>
                  on ? [...was, f.id] : was.filter((id) => id !== f.id)
                )
              }
            >
              {f.label}
              {suggestedFor.includes(f.id) ? " · suggested" : ""}
            </Checkbox>
          ))}
        </fieldset>
      </div>
    </Dialog>
  );
}
