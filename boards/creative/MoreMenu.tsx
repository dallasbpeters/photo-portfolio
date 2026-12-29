import {
  Command as CommandIcon,
  Keyboard,
  MoreHorizontal,
  Sheet,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { BoardItem } from "../../types";
import { PageBuilderButton } from "./PageBuilderButton";
import { SaveToStudio } from "./SaveToStudio";

/**
 * The top bar's "More" button: the editor's less used actions (Page builder,
 * Save to Studio, Airtable, the command palette) in one list, so the bar
 * keeps only Undo, Redo, Export and Done.
 *
 * The list stays mounted while closed, only hidden: an action it holds keeps
 * its own state, as Save to Studio's "Saving…" does after the list closes.
 */
export function MoreMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    // A click on any action in the list closes it, after the action runs.
    const picked = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (list.current?.contains(target) && target.closest("button")) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc, true);
    document.addEventListener("click", picked);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc, true);
      document.removeEventListener("click", picked);
    };
  }, [open]);

  return (
    <div className="creative__more" ref={ref}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="More"
        className="creative__button creative__button--icon"
        onClick={() => setOpen((was) => !was)}
        title="More"
        type="button"
      >
        <MoreHorizontal size={15} />
      </button>
      <div
        className="panel-surface panel-popover creative__more-list"
        hidden={!open}
        ref={list}
      >
        {children}
      </div>
    </div>
  );
}

/** The frame editor's More list: what its top bar no longer shows. */
export function EditorMoreMenu({
  airtable,
  airtableOpen,
  componentScreen,
  empty,
  frame,
  items,
  onAirtable,
  onChange,
  onDesignPage,
  openOverlay,
}: {
  /** Whether the brand has an Airtable table, and its panel is open. */
  airtable: boolean;
  airtableOpen: boolean;
  componentScreen: string | undefined;
  empty: boolean;
  frame: BoardItem;
  items: BoardItem[];
  onAirtable: () => void;
  onChange: (next: BoardItem[]) => void;
  onDesignPage?: () => void;
  openOverlay: (overlay: "palette" | "shortcuts") => void;
}) {
  return (
    <MoreMenu>
      <PageBuilderButton empty={empty} onOpen={onDesignPage} />
      {componentScreen ? null : (
        <SaveToStudio frame={frame} items={items} onChange={onChange} />
      )}
      {airtable ? (
        <button
          aria-pressed={airtableOpen}
          className="creative__button"
          onClick={onAirtable}
          title="The brand's Airtable content"
          type="button"
        >
          <Sheet size={15} />
          Airtable
        </button>
      ) : null}
      <button
        className="creative__button"
        onClick={() => openOverlay("palette")}
        type="button"
      >
        <CommandIcon size={15} />
        Command palette
        <kbd className="creative__more-keys">⌘K</kbd>
      </button>
      <button
        className="creative__button"
        onClick={() => openOverlay("shortcuts")}
        type="button"
      >
        <Keyboard size={15} />
        Keyboard shortcuts
        <kbd className="creative__more-keys">?</kbd>
      </button>
    </MoreMenu>
  );
}
