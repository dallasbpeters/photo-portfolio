import { Collapsible } from "@base-ui/react/collapsible";
import type { ReactNode } from "react";
import "./Panel.css";

export const PANEL_VARIANTS = ["primary", "workspace"] as const;
export type PanelVariant = (typeof PANEL_VARIANTS)[number];

export interface PanelProgress {
  label: string;
  /** 0-100 */
  value: number;
}

export interface PanelProps {
  /** Label of the footer button; omit for no button. */
  actionLabel?: string;
  /** Free content in the body, below the progress bar. */
  children?: ReactNode;
  className?: string;
  /** Show the collapse toggle beside the panel. */
  collapsible?: boolean;
  /** Badge beside the title, e.g. a count of items. */
  count?: ReactNode;
  defaultOpen?: boolean;
  /** Replaces the footer button with custom content. */
  footer?: ReactNode;
  /** An action at the end of the header row, such as an icon button. */
  headerAction?: ReactNode;
  onAction?: () => void;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
  progress?: PanelProgress;
  title: ReactNode;
  /** Which side the collapse toggle sits on. */
  toggleSide?: "left" | "right";
  variant?: PanelVariant;
}

function DotIcon() {
  return (
    <svg
      aria-hidden="true"
      className="panel__count-icon"
      fill="none"
      viewBox="0 0 24 24"
    >
      <path
        clipRule="evenodd"
        d="M1.25 12C1.25 6.06294 6.06294 1.25 12 1.25C17.9371 1.25 22.75 6.06294 22.75 12C22.75 17.9371 17.9371 22.75 12 22.75C6.06294 22.75 1.25 17.9371 1.25 12Z"
        fill="currentColor"
        fillRule="evenodd"
      />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg
      aria-hidden="true"
      className="panel__toggle-icon"
      fill="none"
      viewBox="0 0 24 24"
    >
      <path
        d="m15 5-7 7 7 7"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

/** Collapsible side panel from the brand kit. */
export function Panel({
  actionLabel,
  children,
  className,
  collapsible = true,
  count,
  defaultOpen = true,
  footer,
  headerAction,
  onAction,
  onOpenChange,
  open,
  progress,
  title,
  toggleSide,
  variant = "primary",
}: PanelProps) {
  const side = toggleSide ?? (variant === "workspace" ? "left" : "right");
  const classes = ["panel", variant === "primary" ? "" : `panel--${variant}`];
  if (className) {
    classes.push(className);
  }
  const titleText = typeof title === "string" ? title : "panel";
  const percent = progress
    ? Math.min(100, Math.max(0, Math.round(progress.value)))
    : 0;
  const footerContent =
    footer ??
    (actionLabel ? (
      <button className="panel__action" onClick={onAction} type="button">
        {actionLabel}
      </button>
    ) : null);

  const toggleName = `${open === false ? "Show" : "Hide"} ${titleText === "panel" ? "" : `${titleText} `}panel`;
  return (
    <Collapsible.Root
      className={classes.filter(Boolean).join(" ")}
      data-toggle-side={side}
      defaultOpen={defaultOpen}
      onOpenChange={(next) => onOpenChange?.(next)}
      open={open}
    >
      <Collapsible.Panel className="panel__inner">
        <section aria-label={titleText} className="panel__surface">
          <div className="panel__header">
            <h2 className="panel__heading">{title}</h2>
            {count === undefined ? null : (
              <span className="panel__count">
                <DotIcon />
                <span>{count}</span>
              </span>
            )}
            {headerAction ? (
              <div className="panel__header-action">{headerAction}</div>
            ) : null}
          </div>
          {progress || children ? (
            <div className="panel__body">
              {progress ? (
                <div className="panel__progress">
                  <span className="panel__progress-label">
                    <span>{progress.label}</span>
                    <span className="panel__progress-value">{percent}%</span>
                  </span>
                  <span
                    aria-label={progress.label}
                    aria-valuemax={100}
                    aria-valuemin={0}
                    aria-valuenow={percent}
                    className="panel__track"
                    role="progressbar"
                  >
                    <span
                      className="panel__fill"
                      style={{ inlineSize: `${percent}%` }}
                    />
                  </span>
                </div>
              ) : null}
              {children ? (
                <div className="panel__content">{children}</div>
              ) : null}
            </div>
          ) : null}
          {footerContent ? (
            <div className="panel__footer">{footerContent}</div>
          ) : null}
        </section>
      </Collapsible.Panel>
      {collapsible ? (
        <Collapsible.Trigger
          aria-label={toggleName}
          className="panel__toggle"
          title={toggleName}
        >
          <ArrowIcon />
        </Collapsible.Trigger>
      ) : null}
    </Collapsible.Root>
  );
}
