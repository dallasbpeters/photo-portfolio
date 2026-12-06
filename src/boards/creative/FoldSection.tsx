import { ChevronRight } from "lucide-react";
import { type ReactNode, useState } from "react";
import "./FoldSection.css";

/**
 * A side-panel section that folds away to its title.
 *
 * On a laptop the frame editor's panels hold more than the screen is tall;
 * folding what is not in use gives the rest the room. Open by default, and
 * remembered per section in this browser, since it is a preference about the
 * screen, not about any frame (as the panel widths are, usePanelWidths.ts).
 */

const KEY = "creative-editor:fold:";

const readOpen = (id: string, initial: boolean): boolean => {
  try {
    const stored = localStorage.getItem(KEY + id);
    return stored === null ? initial : stored === "1";
  } catch {
    return initial;
  }
};

export function FoldSection({
  children,
  icon,
  id,
  initiallyOpen = true,
  title,
}: {
  children: ReactNode;
  /** A small icon before the title, as the panel's headings have. */
  icon?: ReactNode;
  /** Names the section in storage: "rail-layers", "brand-copy". */
  id: string;
  initiallyOpen?: boolean;
  title: string;
}) {
  const [open, setOpen] = useState(() => readOpen(id, initiallyOpen));
  const toggle = () =>
    setOpen((was) => {
      try {
        localStorage.setItem(KEY + id, was ? "0" : "1");
      } catch {
        // Private windows can refuse storage; the fold still holds for now.
      }
      return !was;
    });
  return (
    <section className="fold-section">
      <h3 className="fold-section__heading">
        <button
          aria-expanded={open}
          className="fold-section__toggle"
          onClick={toggle}
          type="button"
        >
          <ChevronRight
            aria-hidden
            className="fold-section__chevron"
            size={12}
          />
          {icon}
          {title}
        </button>
      </h3>
      {open ? <div className="fold-section__body">{children}</div> : null}
    </section>
  );
}
