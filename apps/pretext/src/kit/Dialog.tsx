import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import type { ReactElement, ReactNode } from "react";
import "./Dialog.css";

export const DIALOG_VARIANTS = ["default"] as const;
export type DialogVariant = (typeof DIALOG_VARIANTS)[number];

export interface DialogProps {
  cancelLabel?: string;
  /** Extra content between the description and the actions. */
  children?: ReactNode;
  className?: string;
  confirmLabel?: string;
  defaultOpen?: boolean;
  description?: ReactNode;
  onCancel?: () => void;
  /** Called on Confirm. The dialog closes afterwards. */
  onConfirm?: () => void;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
  /** Set false to hide the Cancel / Confirm row. */
  showActions?: boolean;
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
  onCancel,
  onConfirm,
  onOpenChange,
  open,
  showActions = true,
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
          <BaseDialog.Title className="dialog__title">{title}</BaseDialog.Title>
          {description ? (
            <BaseDialog.Description className="dialog__body">
              {description}
            </BaseDialog.Description>
          ) : null}
          {children ? <div className="dialog__content">{children}</div> : null}
          {showActions ? (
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
