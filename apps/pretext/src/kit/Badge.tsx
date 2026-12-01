import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import AiSparklesIcon from "@hugeicons-pro/core-stroke-sharp/AiSparklesIcon";
import Alert01Icon from "@hugeicons-pro/core-stroke-sharp/Alert01Icon";
import BotIcon from "@hugeicons-pro/core-stroke-sharp/BotIcon";
import CheckCheckIcon from "@hugeicons-pro/core-stroke-sharp/CheckCheckIcon";
import CheckIcon from "@hugeicons-pro/core-stroke-sharp/CheckIcon";
import CircleLock02Icon from "@hugeicons-pro/core-stroke-sharp/CircleLock02Icon";
import FolderOpenDotIcon from "@hugeicons-pro/core-stroke-sharp/FolderOpenDotIcon";
import InfoIcon from "@hugeicons-pro/core-stroke-sharp/InfoIcon";
import PauseIcon from "@hugeicons-pro/core-stroke-sharp/PauseIcon";
import PencilEdit02Icon from "@hugeicons-pro/core-stroke-sharp/PencilEdit02Icon";
import SecurityWarningIcon from "@hugeicons-pro/core-stroke-sharp/SecurityWarningIcon";
import UserIcon from "@hugeicons-pro/core-stroke-sharp/UserIcon";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Tooltip } from "./Tooltip";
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
/** Not started yet: a dashed circle, the same shape as the paper Tags (Vin #279). */
const DashedCircleIcon = [
  [
    "path",
    {
      d: "M14 2.20004C13.3538 2.06886 12.6849 2 12 2C11.3151 2 10.6462 2.06886 10 2.20004M21.8 10C21.9311 10.6462 22 11.3151 22 12C22 12.6849 21.9311 13.3538 21.8 14M14 21.8C13.3538 21.9311 12.6849 22 12 22C11.3151 22 10.6462 21.9311 10 21.8M2.20004 14C2.06886 13.3538 2 12.6849 2 12C2 11.3151 2.06886 10.6462 2.20004 10M17.5 3.64702C18.6332 4.39469 19.6053 5.36678 20.353 6.5M20.353 17.5C19.6053 18.6332 18.6332 19.6053 17.5 20.353M6.5 20.353C5.36678 19.6053 4.39469 18.6332 3.64702 17.5M3.64702 6.5C4.39469 5.36678 5.36678 4.39469 6.5 3.64702",
      key: "0",
      stroke: "currentColor",
      strokeLinecap: "round",
      strokeWidth: "1.5",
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
  // Provenance (Vin #126): who wrote it. See stages/Provenance.tsx.
  "ai-draft": { icon: BotIcon, label: "AI draft" },
  "ai-edited": { icon: PencilEdit02Icon, label: "AI draft, edited" },
  "current-stage-complete": {
    icon: CheckIcon,
    label: "Current Stage Complete",
  },
  error: { icon: Alert01Icon, label: "Error" },
  human: { icon: UserIcon, label: "Written by you" },
  info: { icon: InfoIcon, label: "Info" },
  "not-yet-available": { icon: CircleLock02Icon, label: "Not yet Available" },
  optional: { icon: DashedCircleIcon, label: "Optional" },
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
  title,
  ...rest
}: BadgeProps) {
  const badge = (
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
  if (!title) {
    return badge;
  }
  // A title shows as a tooltip on hover and keyboard focus (Vin #203, #212).
  return (
    <Tooltip content={title}>
      <button className="badge__tip" type="button">
        {badge}
      </button>
    </Tooltip>
  );
}
