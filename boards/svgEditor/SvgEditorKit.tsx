import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { ChevronDown } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";

/**
 * The SVG editor's panel parts: an icon button that names itself in a
 * tooltip, and a section that folds. Every action in the panel is one of
 * these, so the panel reads as rows of controls rather than rows of words.
 */

export function IconAction({
  disabled = false,
  icon,
  label,
  onClick,
  pressed,
}: {
  disabled?: boolean;
  icon: IconSvgElement;
  /** Said in the tooltip and to a screen reader. */
  label: string;
  onClick: () => void;
  /** For a toggle: whether it is on. */
  pressed?: boolean;
}) {
  return (
    <Tooltip content={label}>
      <Button
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        onClick={onClick}
        size="icon-sm"
        type="button"
        variant={pressed ? "selected" : "ghost"}
      >
        <HugeiconsIcon icon={icon} size={16} />
      </Button>
    </Tooltip>
  );
}

const FOLDED_KEY = "svg-editor:folded";

const readFolded = (): Set<string> => {
  try {
    const raw = JSON.parse(localStorage.getItem(FOLDED_KEY) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
};

/**
 * A titled part of the panel. Its header folds it; a folded section stays
 * folded the next time the editor opens.
 */
export function PanelSection({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  const [open, setOpen] = useState(() => !readFolded().has(title));
  const toggle = () => {
    const folded = readFolded();
    if (open) {
      folded.add(title);
    } else {
      folded.delete(title);
    }
    localStorage.setItem(FOLDED_KEY, JSON.stringify([...folded]));
    setOpen(!open);
  };
  return (
    <section className="svg-editor-section">
      <button
        aria-expanded={open}
        className="svg-editor-section__head"
        onClick={toggle}
        type="button"
      >
        {title}
        <ChevronDown aria-hidden className="svg-editor-section__chevron" />
      </button>
      {open ? <div className="svg-editor-section__body">{children}</div> : null}
    </section>
  );
}

/** A row of icon actions, wrapping when the panel is narrow. */
export function ActionRow({ children }: { children: ReactNode }) {
  return <div className="svg-editor-section__actions">{children}</div>;
}
