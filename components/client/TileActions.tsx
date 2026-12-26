import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { Loading03Icon } from "@hugeicons-pro/core-stroke-sharp";
import type { ReactNode } from "react";
import { Button } from "../ui/button";
import { ButtonGroup } from "../ui/button-group";
import { Tooltip } from "../ui/tooltip";
import "./DeckFill.css";

/**
 * A design tile's actions, in one row of icon buttons (ButtonGroup): the
 * same on every tile in the client area, whatever it holds.
 */
export function TileActions({ children }: { children: ReactNode }) {
  return (
    <div className="deck-fill__tile-actions">
      <ButtonGroup fullWidth variant="ghost">
        {children}
      </ButtonGroup>
    </div>
  );
}

/**
 * One icon button: its name is its tooltip and what a screen reader says.
 * With `download`, a link that saves the file. `busy` spins the icon.
 */
export function TileAction({
  busy = false,
  danger = false,
  disabled = false,
  download,
  icon,
  label,
  onClick,
}: {
  busy?: boolean;
  /** Takes something away: shown in the danger colour. */
  danger?: boolean;
  disabled?: boolean;
  /** The file to save; the button is then a download link. */
  download?: string;
  icon: IconSvgElement;
  label: string;
  onClick?: () => void;
}) {
  return (
    <Tooltip content={label} side="bottom">
      <Button
        aria-busy={busy || undefined}
        aria-label={label}
        disabled={disabled || busy}
        onClick={onClick}
        size="icon"
        tone={danger ? "danger" : "default"}
        type={download ? undefined : "button"}
        variant="ghost"
        {...(download
          ? {
              nativeButton: false,
              // biome-ignore lint/a11y/useAnchorContent: Base UI draws the button's icon inside this link, and it carries the label
              render: <a aria-label={label} download href={download} />,
            }
          : {})}
      >
        <HugeiconsIcon
          className={busy ? "tile-action__busy" : undefined}
          icon={busy ? Loading03Icon : icon}
        />
      </Button>
    </Tooltip>
  );
}
