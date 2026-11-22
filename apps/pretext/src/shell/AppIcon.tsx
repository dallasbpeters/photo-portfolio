import { HugeiconsIcon, type HugeiconsIconProps } from "@hugeicons/react";
import type { ReactNode } from "react";

/**
 * Stroke width for every icon in the app. Hugeicons draws at 1.5 by default,
 * which reads thin beside the kit's 500-weight labels; 2 matches the kit's
 * own hand-drawn icons (the check badge, the menu chevron).
 */
export const ICON_STROKE_WIDTH = 2;

/** Default glyph size, in px, for icons inside buttons and menus. */
export const ICON_SIZE = 16;

export type AppIconProps = Omit<HugeiconsIconProps, "ref">;

/**
 * The one way to draw a Hugeicons glyph in this app: stroke width 2, 16px,
 * hidden from assistive tech (the button or link beside it carries the name).
 */
export function AppIcon({
  size = ICON_SIZE,
  strokeWidth = ICON_STROKE_WIDTH,
  ...rest
}: AppIconProps) {
  return (
    <HugeiconsIcon
      aria-hidden="true"
      focusable="false"
      size={size}
      strokeWidth={strokeWidth}
      {...rest}
    />
  );
}

/** A menu row: icon and label on one line, vertically centred. */
export function MenuLabel({
  children,
  icon,
}: {
  children: ReactNode;
  icon: HugeiconsIconProps["icon"];
}) {
  return (
    <span className="menu-label">
      <AppIcon icon={icon} />
      <span>{children}</span>
    </span>
  );
}
