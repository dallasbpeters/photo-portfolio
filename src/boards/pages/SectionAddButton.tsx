import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PageContentSection } from "../../../config/pageSections.js";
import { sectionTiles } from "./sectionInsert";
import { sectionNode } from "./sectionSelection";

/**
 * The "+" on the bottom edge of the section under the pointer, as Webflow
 * and Framer put one between sections: it opens the section designs, and
 * the one chosen goes in right after that section.
 */
export function SectionAddButton({
  disabled,
  hovered,
  onAdd,
  sections,
}: {
  disabled: boolean;
  hovered: string | null;
  /** A section Insert value, and the section it goes after. */
  onAdd: (value: string, after: string) => void;
  sections?: PageContentSection[];
}) {
  // Open for one section, held while the pointer goes to the menu.
  const [openFor, setOpenFor] = useState<string | null>(null);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!openFor) {
      return;
    }
    const away = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) {
        setOpenFor(null);
      }
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenFor(null);
      }
    };
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", key);
    };
  }, [openFor]);
  const id = openFor ?? hovered;
  const section = sections?.find((s) => s.id === id);
  // A Sky sits behind the page: what goes after it goes after its screen.
  if (disabled || !section || section.placement === "stage") {
    return null;
  }
  const box = sectionNode(
    document.querySelector(".page-builder__screen"),
    section
  )?.getBoundingClientRect();
  if (!box) {
    return null;
  }
  const left = box.left + box.width / 2;
  const top = Math.min(box.bottom, window.innerHeight - 24);
  return (
    <div className="section-add" ref={menu} style={{ left, top }}>
      <button
        aria-expanded={openFor === section.id}
        aria-label="Add a section after this one"
        className="section-add__button"
        onClick={() => setOpenFor(openFor ? null : section.id)}
        title="Add a section after this one"
        type="button"
      >
        <Plus aria-hidden size={14} />
      </button>
      {openFor === section.id ? (
        <div
          aria-label="Section designs"
          className="section-add__menu"
          role="menu"
        >
          {sectionTiles().map((tile) => (
            <button
              className="section-add__item"
              key={tile.value}
              onClick={() => {
                setOpenFor(null);
                onAdd(tile.value, section.id);
              }}
              role="menuitem"
              type="button"
            >
              <span>{tile.label}</span>
              <small>{tile.hint}</small>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
