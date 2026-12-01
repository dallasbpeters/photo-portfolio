import type { IconSvgElement } from "@hugeicons/react";
import Alert02Icon from "@hugeicons-pro/core-stroke-sharp/Alert02Icon";
import AlertCircleIcon from "@hugeicons-pro/core-stroke-sharp/AlertCircleIcon";
import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import CheckmarkCircle02Icon from "@hugeicons-pro/core-stroke-sharp/CheckmarkCircle02Icon";
import InformationCircleIcon from "@hugeicons-pro/core-stroke-sharp/InformationCircleIcon";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Glyph } from "../stages/Glyph";
import "./Alert.css";

/**
 * Alert, for the brand kit ("Alert · Info", "· Success", "· Warning",
 * "· Danger"). Until the kit has it, Alert.css draws it from the palette;
 * once it does, the kit's styles arrive through api/brand-kit like every
 * other component's.
 */
export const ALERT_VARIANTS = ["info", "success", "warning", "danger"] as const;
export type AlertVariant = (typeof ALERT_VARIANTS)[number];

const ICONS: Record<AlertVariant, IconSvgElement> = {
  danger: AlertCircleIcon,
  info: InformationCircleIcon,
  success: CheckmarkCircle02Icon,
  warning: Alert02Icon,
};

export interface AlertProps
  extends Omit<ComponentPropsWithoutRef<"div">, "title"> {
  /** A button or link that acts on the alert. */
  action?: ReactNode;
  children?: ReactNode;
  /** Replace the tone's icon; `null` drops it. */
  icon?: IconSvgElement | null;
  /** Shows a dismiss button. */
  onDismiss?: () => void;
  title?: ReactNode;
  variant?: AlertVariant;
}

export function Alert({
  action,
  children,
  className,
  icon,
  onDismiss,
  role,
  title,
  variant = "info",
  ...rest
}: AlertProps) {
  const classes = ["alert", `alert--${variant}`, className];
  const glyph = icon === undefined ? ICONS[variant] : icon;
  return (
    <div
      className={classes.filter(Boolean).join(" ")}
      // Danger is announced at once; the others are read in turn.
      role={role ?? (variant === "danger" ? "alert" : "status")}
      {...rest}
    >
      {glyph ? <Glyph className="alert__icon" icon={glyph} /> : null}
      <div className="alert__content">
        {title ? <strong className="alert__title">{title}</strong> : null}
        {children ? <div className="alert__body">{children}</div> : null}
        {action ? <div className="alert__action">{action}</div> : null}
      </div>
      {onDismiss ? (
        <button
          aria-label="Dismiss"
          className="alert__dismiss"
          onClick={onDismiss}
          type="button"
        >
          <Glyph icon={Cancel01Icon} />
        </button>
      ) : null}
    </div>
  );
}
