import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import type {
  ComponentPropsWithoutRef,
  ComponentPropsWithRef,
  ReactElement,
  ReactNode,
} from "react";
import "./Tooltip.css";

/** Every tooltip variant the brand-kit doc has. */
export const TOOLTIP_VARIANTS = ["primary"] as const;
export type TooltipVariant = (typeof TOOLTIP_VARIANTS)[number];

type Side = "top" | "right" | "bottom" | "left";

function classes(...names: (string | false | undefined)[]): string {
  return names.filter(Boolean).join(" ");
}

export interface TooltipProps
  extends Omit<
    ComponentPropsWithRef<"button">,
    "children" | "className" | "content" | "disabled"
  > {
  /**
   * The trigger: one focusable element (a button or link). It receives the
   * hover/focus handlers and `aria-describedby`.
   */
  children: ReactElement;
  className?: string;
  /** What the tooltip says. */
  content: ReactNode;
  /** Open delay in ms (default 600, base-ui's default). */
  delay?: number;
  disabled?: boolean;
  side?: Side;
  variant?: TooltipVariant;
}

/**
 * Tooltip from the brand kit, built on base-ui: opens on hover and on
 * keyboard focus, closes on Escape and blur, and is positioned in a portal.
 */
export function Tooltip({
  children,
  className,
  content,
  delay,
  disabled = false,
  side = "top",
  variant = "primary",
  ...rest
}: TooltipProps) {
  // Extra props (from a Dialog or Menu trigger wrapping this) reach the trigger.
  return (
    <BaseTooltip.Root disabled={disabled}>
      <BaseTooltip.Trigger {...rest} delay={delay} render={children} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner side={side} sideOffset={8}>
          <BaseTooltip.Popup
            className={classes(
              "tooltip",
              `tooltip--${variant}`,
              "tooltip--floating",
              className
            )}
          >
            {content}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}

/** Wrap a screen (or the app) so neighbouring tooltips share one delay. */
export const TooltipProvider = BaseTooltip.Provider;

export interface TooltipBubbleProps extends ComponentPropsWithoutRef<"span"> {
  variant?: TooltipVariant;
}

/** The tooltip's look on its own, always shown: for a kit page or a static hint. */
export function TooltipBubble({
  children = "Primary",
  className,
  variant = "primary",
  ...rest
}: TooltipBubbleProps) {
  return (
    <span
      {...rest}
      className={classes("tooltip", `tooltip--${variant}`, className)}
      role="tooltip"
    >
      {children}
    </span>
  );
}
