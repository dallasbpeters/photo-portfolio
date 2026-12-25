import type { Editor } from "@tiptap/react";
import { useEffect, useRef, useState } from "react";
import "./SlashMenu.css";

/**
 * The Pages editor's "/" menu: type / at the start of a line or after a
 * space, and every block the editor has is a keystroke away. Typing more
 * narrows it, the arrow keys move through it, Enter puts the block in and
 * Escape closes it. The "/query" typed is taken out when a block goes in.
 *
 * Built on the editor's own events, with no extra package: a Tiptap
 * package out of step with the rest once broke Enter in this editor.
 */

export interface SlashItem {
  /** More words that should find it ("h2", "ul", "code"). */
  keywords: string;
  /** What it is, read by the menu and matched by what is typed. */
  label: string;
  run: (editor: Editor) => void;
}

/** "/" and what follows it, at the start of a block or after a space. */
const SLASH = /(?:^|\s)\/([\w-]{0,24})$/;

interface Open {
  from: number;
  left: number;
  query: string;
  top: number;
}

/** Where the "/" was typed, and what has been typed after it, or null. */
const slashAt = (editor: Editor): Open | null => {
  const { selection } = editor.state;
  if (!selection.empty || editor.isActive("codeBlock")) {
    return null;
  }
  const { $from } = selection;
  const before = $from.parent.textBetween(0, $from.parentOffset, "\n", "\n");
  const match = before.match(SLASH);
  if (!match) {
    return null;
  }
  const query = match[1] ?? "";
  const from = selection.from - query.length - 1;
  const at = editor.view.coordsAtPos(selection.from);
  return { from, left: at.left, query, top: at.bottom };
};

const matches = (item: SlashItem, query: string) =>
  `${item.label} ${item.keywords}`.toLowerCase().includes(query.toLowerCase());

export function SlashMenu({
  editor,
  items,
}: {
  editor: Editor;
  items: SlashItem[];
}) {
  const [open, setOpen] = useState<Open | null>(null);
  const [active, setActive] = useState(0);
  const shown = open ? items.filter((item) => matches(item, open.query)) : [];
  // The latest, for the key handler the editor holds on to.
  const state = useRef({ active, open, shown });
  state.current = { active, open, shown };

  useEffect(() => {
    const read = () => {
      const next = slashAt(editor);
      setOpen((was) => {
        if (next?.query !== was?.query) {
          setActive(0);
        }
        return next;
      });
    };
    editor.on("update", read);
    editor.on("selectionUpdate", read);
    const close = () => setOpen(null);
    editor.on("blur", close);
    return () => {
      editor.off("update", read);
      editor.off("selectionUpdate", read);
      editor.off("blur", close);
    };
  }, [editor]);

  const choose = (item: SlashItem | undefined) => {
    const now = state.current.open;
    if (!(item && now)) {
      return;
    }
    // The "/query" goes, then the block goes in where it was: only when what
    // is there is still exactly the "/query" typed, so a stale place never
    // takes away anything else.
    const to = editor.state.selection.from;
    const typed = editor.state.doc.textBetween(now.from, to, "\n", "\n");
    if (typed === `/${now.query}`) {
      editor.chain().focus().deleteRange({ from: now.from, to }).run();
    }
    item.run(editor);
    setOpen(null);
  };
  const chooseRef = useRef(choose);
  chooseRef.current = choose;

  // The menu's keys, ahead of the editor's own while it is open: Enter picks
  // rather than making a new line, and the arrows move through the menu.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { open: now, shown: list, active: at } = state.current;
      if (!now || list.length === 0) {
        return;
      }
      // The editor listens on this same element and acts even on a key
      // already prevented: stopped here, before it, the key is the menu's.
      const take = () => {
        event.preventDefault();
        event.stopImmediatePropagation();
      };
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        take();
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActive((at + step + list.length) % list.length);
      } else if (event.key === "Enter" || event.key === "Tab") {
        take();
        chooseRef.current(list[at]);
      } else if (event.key === "Escape") {
        take();
        setOpen(null);
      }
    };
    const { dom } = editor.view;
    dom.addEventListener("keydown", onKey, true);
    return () => dom.removeEventListener("keydown", onKey, true);
  }, [editor]);

  if (!open || shown.length === 0) {
    return null;
  }
  return (
    <div
      aria-label="Insert a block"
      className="slash-menu"
      role="listbox"
      style={{ left: open.left, top: open.top + 6 }}
    >
      {shown.map((item, i) => (
        <button
          aria-selected={i === active}
          className="slash-menu__item"
          key={item.label}
          // Before the editor loses focus, so the "/query" is still there.
          onMouseDown={(event) => {
            event.preventDefault();
            choose(item);
          }}
          onMouseEnter={() => setActive(i)}
          role="option"
          type="button"
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
