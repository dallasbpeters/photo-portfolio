import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import type { ReactElement, ReactNode } from "react";
import { Glyph } from "../stages/Glyph";
import "./Dialog.css";

/** "drawer": full height at the right edge, for long forms and pasted text. */
export const DIALOG_VARIANTS = ["default", "drawer"] as const;
export type DialogVariant = (typeof DIALOG_VARIANTS)[number];

export interface DialogProps {
  cancelLabel?: string;
  /** Extra content between the description and the actions. */
  children?: ReactNode;
  className?: string;
  confirmLabel?: string;
  defaultOpen?: boolean;
  description?: ReactNode;
  /** Custom footer content. Replaces the default Cancel / Confirm row. */
  footer?: ReactNode;
  onCancel?: () => void;
  /** Called on Confirm. The dialog closes afterwards. */
  onConfirm?: () => void;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
  /** Set false to hide the Cancel / Confirm row. */
  showActions?: boolean;
  /** Adds an icon close control in the top-right corner. */
  showCloseButton?: boolean;
  title: ReactNode;
  /** Element that opens the dialog, e.g. <Button>Delete</Button>. */
  trigger?: ReactElement;
  variant?: DialogVariant;
}

/** Modal dialog from the brand kit. Focus is trapped and Escape closes it. */
export function Dialog({
  cancelLabel = "Cancel",
  children,
  className,
  confirmLabel = "Confirm",
  defaultOpen,
  description,
  footer,
  onCancel,
  onConfirm,
  onOpenChange,
  open,
  showActions = true,
  showCloseButton = false,
  title,
  trigger,
  variant = "default",
}: DialogProps) {
  const classes = ["dialog", variant === "default" ? "" : `dialog--${variant}`];
  if (className) {
    classes.push(className);
  }
  return (
    <BaseDialog.Root
      defaultOpen={defaultOpen}
      onOpenChange={(next) => onOpenChange?.(next)}
      open={open}
    >
      {trigger ? <BaseDialog.Trigger render={trigger} /> : null}
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="dialog__backdrop" />
        <BaseDialog.Popup className={classes.filter(Boolean).join(" ")}>
          {showCloseButton ? (
            <BaseDialog.Close
              aria-label="Close dialog"
              className="dialog__close"
            >
              <Glyph icon={Cancel01Icon} />
            </BaseDialog.Close>
          ) : null}
          <BaseDialog.Title className="dialog__title">{title}</BaseDialog.Title>
          {description ? (
            <BaseDialog.Description className="dialog__body">
              {description}
            </BaseDialog.Description>
          ) : null}
          {children ? <div className="dialog__content">{children}</div> : null}
          {footer ? <div className="dialog__footer">{footer}</div> : null}
          {!footer && showActions ? (
            <div className="dialog__actions">
              <BaseDialog.Close className="dialog__action" onClick={onCancel}>
                {cancelLabel}
              </BaseDialog.Close>
              <BaseDialog.Close className="dialog__action" onClick={onConfirm}>
                {confirmLabel}
              </BaseDialog.Close>
            </div>
          ) : null}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
