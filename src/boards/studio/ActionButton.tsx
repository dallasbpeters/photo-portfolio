import type { IconSvgElement } from "@hugeicons/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Tooltip } from "@/components/ui/tooltip";

/**
 * One action, as an icon. The name is the button's accessible name and the
 * first line of its tooltip, so nothing is lost by dropping the words.
 */
export function ActionButton({
  className = "studio__button",
  icon,
  label,
  onClick,
  tip,
}: {
  className?: string;
  icon: IconSvgElement;
  label: string;
  onClick: () => void;
  /** More than the name, when the name alone does not say enough. */
  tip?: string;
}) {
  return (
    <Tooltip content={tip ? `${label}: ${tip}` : label}>
      <button
        aria-label={label}
        className={`${className} studio__button--icon`}
        onClick={onClick}
        type="button"
      >
        <HugeiconsIcon icon={icon} size={16} />
      </button>
    </Tooltip>
  );
}
