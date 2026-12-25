import type { IconSvgElement } from "@hugeicons/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Tooltip } from "@/components/ui/tooltip";

import { useActiveBrand } from "../brand/ActiveBrand";

/**
 * One action, as an icon; with its name beside it in a client's own area,
 * where the tools are met for the first time. The name is the button's accessible name and the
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
  const named = Boolean(useActiveBrand()?.client);
  return (
    <Tooltip content={tip ? `${label}: ${tip}` : label}>
      <button
        aria-label={label}
        className={named ? className : `${className} studio__button--icon`}
        onClick={onClick}
        type="button"
      >
        <HugeiconsIcon icon={icon} size={16} />
        {named ? label : null}
      </button>
    </Tooltip>
  );
}
