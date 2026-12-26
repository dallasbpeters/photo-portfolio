import type { HTMLAttributes } from "react";
import "./Button.css";

/**
 * Buttons joined into one control (Button.css): no space between them,
 * square inner corners, one shared border. `ghost` puts borderless buttons
 * in one outline with a line between each, as for a row of icon buttons.
 */
export function ButtonGroup({
  fullWidth = false,
  orientation = "horizontal",
  variant,
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  /** Fills its row, the buttons sharing the width evenly. */
  fullWidth?: boolean;
  orientation?: "horizontal" | "vertical";
  variant?: "ghost";
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a row of buttons, not form fields: a fieldset would bring a legend and a border it does not want
    <div
      data-full-width={fullWidth || undefined}
      data-orientation={orientation}
      data-slot="button-group"
      data-variant={variant}
      role="group"
      {...props}
    />
  );
}
