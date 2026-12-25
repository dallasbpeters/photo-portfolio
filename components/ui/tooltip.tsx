import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import type { ReactElement, ReactNode } from "react";
import "./tooltip.css";

type Side = "top" | "right" | "bottom" | "left";

/**
 * The app's tooltip: opens at once on hover and on keyboard focus, closes
 * on Escape and blur, and draws in a portal above every panel and menu
 * (--z-tooltip), so a board's floating chrome can't cover it.
 *
 * Built on this app's own base-ui. The Pretext kit's Tooltip loads base-ui
 * and React from apps/pretext, a second copy, and inside the board it
 * failed: no tooltip ever opened.
 */
export function Tooltip({
  children,
  content,
  delay = 0,
  disabled = false,
  side = "top",
}: {
  /** The trigger: one focusable element (a button or link). */
  children: ReactElement;
  /** What the tooltip says. */
  content: ReactNode;
  /** Open delay in ms; 0, at once, unless asked. */
  delay?: number;
  disabled?: boolean;
  side?: Side;
}) {
  return (
    <BaseTooltip.Root disabled={disabled}>
      <BaseTooltip.Trigger delay={delay} render={children} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner
          className="ui-tooltip__positioner"
          side={side}
          sideOffset={6}
        >
          <BaseTooltip.Popup className="ui-tooltip">
            {content}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}

/** Neighbouring tooltips share one delay: moving along a row stays open. */
export const TooltipProvider = BaseTooltip.Provider;
