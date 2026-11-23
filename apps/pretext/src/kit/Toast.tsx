import { Toast as BaseToast } from "@base-ui/react/toast";
import type { ReactNode } from "react";
import "./Toast.css";

export const TOAST_VARIANTS = ["primary"] as const;
export type ToastVariant = (typeof TOAST_VARIANTS)[number];

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="1em"
      viewBox="0 0 24 24"
      width="1em"
    >
      <path
        d="M18 6 6 18M6 6l12 12"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}

export interface ToastProps {
  actionLabel?: string;
  children?: ReactNode;
  className?: string;
  onAction?: () => void;
  /** Close button is shown only when this is set. */
  onClose?: () => void;
  variant?: ToastVariant;
}

/**
 * Static toast, for a kit page or for rendering inline. Live, timed toasts
 * come from <ToastProvider> and useToast().
 */
export function Toast({
  actionLabel,
  children = "Primary",
  className,
  onAction,
  onClose,
  variant = "primary",
}: ToastProps) {
  const classes = ["toast", variant === "primary" ? "" : `toast--${variant}`];
  if (className) {
    classes.push(className);
  }
  return (
    <div className={classes.filter(Boolean).join(" ")} role="status">
      <span className="toast__text">{children}</span>
      {actionLabel ? (
        <button className="toast__action" onClick={onAction} type="button">
          {actionLabel}
        </button>
      ) : null}
      {onClose ? (
        <button
          aria-label="Close"
          className="toast__close"
          onClick={onClose}
          type="button"
        >
          <CloseIcon />
        </button>
      ) : null}
    </div>
  );
}

interface ToastData {
  actionLabel?: string;
  onAction?: () => void;
  variant?: ToastVariant;
}

function ToastList() {
  const { close, toasts } = BaseToast.useToastManager<ToastData>();
  return toasts.map((toast) => {
    const variant = toast.data?.variant ?? "primary";
    return (
      <BaseToast.Root
        className={
          variant === "primary"
            ? "toast toast-viewport__item"
            : `toast toast--${variant} toast-viewport__item`
        }
        key={toast.id}
        toast={toast}
      >
        <BaseToast.Description className="toast__text" />
        {toast.data?.actionLabel ? (
          <BaseToast.Action
            className="toast__action"
            // The action is done once: Undo puts things back, then the
            // toast goes, so it can't be pressed a second time.
            onClick={() => {
              toast.data?.onAction?.();
              close(toast.id);
            }}
          >
            {toast.data.actionLabel}
          </BaseToast.Action>
        ) : null}
        <BaseToast.Close aria-label="Close" className="toast__close">
          <CloseIcon />
        </BaseToast.Close>
      </BaseToast.Root>
    );
  });
}

/** Mount once near the app root. Toasts stack bottom-right and announce politely. */
export function ToastProvider({
  children,
  timeout = 5000,
}: {
  children?: ReactNode;
  timeout?: number;
}) {
  return (
    <BaseToast.Provider timeout={timeout}>
      {children}
      <BaseToast.Portal>
        <BaseToast.Viewport className="toast-viewport">
          <ToastList />
        </BaseToast.Viewport>
      </BaseToast.Portal>
    </BaseToast.Provider>
  );
}

export interface ShowToastOptions {
  actionLabel?: string;
  onAction?: () => void;
  priority?: "low" | "high";
  /**
   * ms before auto-dismiss; 0 keeps it until closed. A toast with an action
   * (Undo) stays up to a minute, so the action is there to reach.
   */
  timeout?: number;
  variant?: ToastVariant;
}

/** How long a toast with an action stays, unless it is closed first. */
export const ACTION_TOAST_TIMEOUT = 60_000;

/** Inside <ToastProvider>: toast("Saved") shows a toast and returns its id. */
export function useToast() {
  const manager = BaseToast.useToastManager<ToastData>();
  const toast = (message: ReactNode, options: ShowToastOptions = {}) =>
    manager.add({
      data: {
        actionLabel: options.actionLabel,
        onAction: options.onAction,
        variant: options.variant,
      },
      description: message,
      priority: options.priority,
      timeout:
        options.timeout ??
        (options.actionLabel ? ACTION_TOAST_TIMEOUT : undefined),
    });
  return { close: manager.close, toast };
}
