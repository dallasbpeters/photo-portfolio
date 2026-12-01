import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import AiSparklesIcon from "@hugeicons-pro/core-stroke-sharp/AiSparklesIcon";
import Alert01Icon from "@hugeicons-pro/core-stroke-sharp/Alert01Icon";
import CheckCheckIcon from "@hugeicons-pro/core-stroke-sharp/CheckCheckIcon";
import CheckIcon from "@hugeicons-pro/core-stroke-sharp/CheckIcon";
import CircleLock02Icon from "@hugeicons-pro/core-stroke-sharp/CircleLock02Icon";
import FolderOpenDotIcon from "@hugeicons-pro/core-stroke-sharp/FolderOpenDotIcon";
import GitForkIcon from "@hugeicons-pro/core-stroke-sharp/GitForkIcon";
import InfoIcon from "@hugeicons-pro/core-stroke-sharp/InfoIcon";
import PauseIcon from "@hugeicons-pro/core-stroke-sharp/PauseIcon";
import SecurityWarningIcon from "@hugeicons-pro/core-stroke-sharp/SecurityWarningIcon";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import "./Badge.css";

const FilledCircleIcon = [
  [
    "path",
    {
      clipRule: "evenodd",
      d: "M1.25 12C1.25 6.06294 6.06294 1.25 12 1.25C17.9371 1.25 22.75 6.06294 22.75 12C22.75 17.9371 17.9371 22.75 12 22.75C6.06294 22.75 1.25 17.9371 1.25 12Z",
      fill: "currentColor",
      fillRule: "evenodd",
      key: "0",
    },
  ],
] as const satisfies IconSvgElement;
const FilledCheckIcon = [
  [
    "path",
    {
      d: "M18.2929 6.29285C18.6834 5.90238 19.3164 5.90238 19.7069 6.29285C20.0974 6.68337 20.0974 7.31639 19.7069 7.70692L9.70694 17.7069C9.31641 18.0974 8.68338 18.0974 8.29287 17.7069L4.29287 13.7069C3.90236 13.3164 3.90239 12.6834 4.29287 12.2929C4.6834 11.9023 5.31641 11.9023 5.70694 12.2929L8.99991 15.5858L18.2929 6.29285Z",
      fill: "currentColor",
      key: "0",
    },
  ],
] as const satisfies IconSvgElement;

const variants = {
  active: { icon: FilledCircleIcon, label: "Active" },
  ai: { icon: AiSparklesIcon, label: "Generated" },
  "current-stage-complete": {
    icon: CheckIcon,
    label: "Current Stage Complete",
  },
  error: { icon: Alert01Icon, label: "Error" },
  info: { icon: InfoIcon, label: "Info" },
  "not-yet-available": { icon: CircleLock02Icon, label: "Not yet Available" },
  optional: { icon: GitForkIcon, label: "Optional" },
  paused: { icon: PauseIcon, label: "Paused" },
  provided: { icon: CheckCheckIcon, label: "Provided" },
  "ready-to-open": { icon: FolderOpenDotIcon, label: "Ready to open" },
  success: { icon: FilledCheckIcon, label: "Success" },
  warning: { icon: SecurityWarningIcon, label: "Warning" },
} as const;
export type BadgeVariant = keyof typeof variants;

/** Every badge variant, in the order the brand-kit doc lists them. */
export const BADGE_VARIANTS = [
  "active",
  "paused",
  "ai",
  "warning",
  "success",
  "error",
  "info",
  "provided",
  "optional",
  "ready-to-open",
  "not-yet-available",
  "current-stage-complete",
] as const satisfies readonly BadgeVariant[];

/** The default text each variant carries, as the doc writes it. */
export function badgeLabel(variant: BadgeVariant): string {
  return variants[variant].label;
}

export interface BadgeProps
  extends Omit<ComponentPropsWithoutRef<"span">, "children"> {
  children?: ReactNode;
  /** Replace the variant's icon; `null` drops it. */
  icon?: IconSvgElement | null;
  variant: BadgeVariant;
}

/** Status badge from the brand kit: one block, a modifier per variant. */
export function Badge({
  variant,
  children,
  className,
  icon = variants[variant].icon,
  ...rest
}: BadgeProps) {
  return (
    <span
      {...rest}
      className={["badge", `badge--${variant}`, className]
        .filter(Boolean)
        .join(" ")}
    >
      {icon !== null && (
        <HugeiconsIcon aria-hidden="true" className="badge__icon" icon={icon} />
      )}
      <span>{children ?? variants[variant].label}</span>
    </span>
  );
}
