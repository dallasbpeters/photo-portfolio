import type { KeyboardEvent } from "react";
import type { PageContentSection } from "../../../config/pageSections.js";
import type { SectionPick } from "./SectionPopover";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

const typing = (target: EventTarget) =>
  target instanceof HTMLElement &&
  Boolean(target.closest("input, textarea, select, [contenteditable=true]"));

/** An anchor no other section has: "pricing-2", "pricing-3"… */
const freeAnchor = (sections: PageContentSection[], anchor: string) => {
  const taken = new Set(sections.map((s) => s.anchor));
  let n = 2;
  while (taken.has(`${anchor}-${n}`)) {
    n += 1;
  }
  return `${anchor}-${n}`;
};

/**
 * The selected section's keys, as Framer's for a selected layer: Esc lets
 * go of it, Delete
 * removes it, ⌘D duplicates it after itself, ⌥↑ and ⌥↓ move it. Each is one
 * step that ⌘Z takes back. True when a key was used.
 */
export const sectionShortcut = (
  event: KeyboardEvent<HTMLElement>,
  editor: Editor,
  pick: SectionPick | null,
  setPick: (pick: SectionPick | null) => void
): boolean => {
  if (!pick || editor.selected || typing(event.target)) {
    return false;
  }
  // Esc lets go of the section, as of a layer: it doesn't close the builder.
  if (event.key === "Escape") {
    event.preventDefault();
    setPick(null);
    return true;
  }
  if (pick.elementId) {
    return false;
  }
  const sections = editor.page.sections ?? [];
  const at = sections.findIndex((s) => s.id === pick.id);
  const section = sections[at];
  if (!section) {
    return false;
  }
  const save = (next: PageContentSection[]) =>
    editor.write({ ...editor.resolved, sections: next });
  const command = event.metaKey || event.ctrlKey;
  if (!command && (event.key === "Delete" || event.key === "Backspace")) {
    event.preventDefault();
    save(sections.filter((s) => s.id !== section.id));
    setPick(null);
    return true;
  }
  if (command && event.code === "KeyD") {
    event.preventDefault();
    // One Stage header, one hero, one Sky a page: the copy is a section.
    const single = ["stage", "hero", "sky"].includes(section.placement);
    const copy: PageContentSection = {
      ...structuredClone(section),
      anchor: freeAnchor(sections, section.anchor),
      id: crypto.randomUUID(),
      ...(single ? { placement: "section" as const } : {}),
    };
    save([...sections.slice(0, at + 1), copy, ...sections.slice(at + 1)]);
    setPick({ id: copy.id, x: 0, y: 0 });
    return true;
  }
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (event.altKey && step) {
    event.preventDefault();
    const to = at + step;
    if (to >= 0 && to < sections.length) {
      const next = [...sections];
      next.splice(at, 1);
      next.splice(to, 0, section);
      save(next);
    }
    return true;
  }
  return false;
};
