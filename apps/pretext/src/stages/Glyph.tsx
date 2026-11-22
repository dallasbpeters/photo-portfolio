import type { IconSvgElement } from "@hugeicons/react";
import { AppIcon, ICON_STROKE_WIDTH } from "../shell/AppIcon";

/** Every stage icon is drawn at the app's one stroke: heavier than 1.5. */
export const GLYPH_STROKE = ICON_STROKE_WIDTH;

/**
 * One hugeicons glyph, drawn through the app's shared AppIcon (stroke 2).
 * Decorative: the button or label beside it carries the name.
 */
export function Glyph({
  icon,
  size = 16,
  className,
}: {
  icon: IconSvgElement;
  size?: number;
  className?: string;
}) {
  return <AppIcon className={className} icon={icon} size={size} />;
}
