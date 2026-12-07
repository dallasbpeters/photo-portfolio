import type { ReactNode } from "react";

/**
 * The kit's alert, the one every notice in the app is: the brand kit's
 * exported alert markup, styled by its .alert-* classes from /api/brand-kit,
 * so a change in the kit is a change here.
 *
 * - danger: something failed; read out at once.
 * - primary: something just happened, or must be done now (a secret to copy).
 * - secondary: information, and empty lists.
 */

export type AlertVariant = "primary" | "secondary" | "danger";

const InfoIcon = ({ className }: { className: string }) => (
  <svg
    aria-hidden="true"
    className={className}
    fill="none"
    height="17"
    viewBox="0 0 24 24"
    width="17"
  >
    <circle
      cx="12"
      cy="12"
      r="10"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    />
    <path
      d="M12 16V12"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    />
    <path
      d="M12.125 8.25H12M12.25 8.25C12.25 8.11193 12.1381 8 12 8C11.8619 8 11.75 8.11193 11.75 8.25C11.75 8.38807 11.8619 8.5 12 8.5C12.1381 8.5 12.25 8.38807 12.25 8.25Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    />
  </svg>
);

export function Alert({
  children,
  className,
  onDismiss,
  title,
  variant = "secondary",
}: {
  /** The message. Links and buttons may go in it. */
  children?: ReactNode;
  className?: string;
  /** Shows the kit's dismiss button. */
  onDismiss?: () => void;
  /** A short bold first line. */
  title?: ReactNode;
  variant?: AlertVariant;
}) {
  const cls = `alert-${variant}`;
  return (
    <div
      className={className ? `${cls} ${className}` : cls}
      role={variant === "danger" ? "alert" : "status"}
    >
      <span aria-hidden="true" className={`${cls}__icon`}>
        <InfoIcon className={`${cls}__icon`} />
      </span>
      <div className={`${cls}__text`}>
        {title ? <strong className={`${cls}__title`}>{title}</strong> : null}
        {children ? <div className={`${cls}__body`}>{children}</div> : null}
      </div>
      {onDismiss ? (
        <button
          aria-label="Dismiss"
          className={`${cls}__close`}
          onClick={onDismiss}
          type="button"
        >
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
        </button>
      ) : null}
    </div>
  );
}
