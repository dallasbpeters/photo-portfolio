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
 * A solid icon draws its detail as a cut-out; a stroke on top fills the hole
 * in, so solid icons (filled shapes, no stroke of their own) get none.
 */
const isSolid = (icon: unknown) => {
  if (!Array.isArray(icon) || icon.length === 0) {
    return false;
  }
  const attrs = icon.map((p) => (Array.isArray(p) ? (p[1] ?? {}) : {}));
  return (
    attrs.some((a) => a.fill && a.fill !== "none") &&
    !attrs.some((a) => a.stroke && a.stroke !== "none")
  );
};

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
      strokeWidth={isSolid(rest.icon) ? undefined : strokeWidth}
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
