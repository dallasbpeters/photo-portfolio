import type { KeyboardEvent } from "react";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { restacked } from "./PageCanvasMenu";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

/** The layer that holds `id` in a slot or a group, if it is nested. */
export const parentOf = (
  all: ReviewConceptElement[],
  id: string
): ReviewConceptElement | undefined =>
  all.find(
    (el) =>
      el.group?.elements.some((child) => child.id === id) ||
      Object.values(el.slots ?? {}).some((slot) =>
        slot.elements.some((child) => child.id === id)
      )
  );

/** The first layer inside `el`, in a group or its first filled slot. */
export const firstChildOf = (el: ReviewConceptElement): string | undefined =>
  el.group?.elements[0]?.id ??
  Object.values(el.slots ?? {}).find((slot) => slot.elements.length > 0)
    ?.elements[0]?.id;

/** The key as a layout-free name: "c", "]" or "[" whatever ⌥ or ⇧ do to
 * the character, falling back to `key` for events that carry no `code`. */
const keyName = (event: KeyboardEvent<HTMLElement>) => {
  if (event.code.startsWith("Key")) {
    return event.code.slice(3).toLowerCase();
  }
  if (event.code === "BracketLeft" || event.code === "BracketRight") {
    return event.code === "BracketLeft" ? "[" : "]";
  }
  return event.key.toLowerCase();
};

export const typing = (target: EventTarget) =>
  target instanceof HTMLElement &&
  Boolean(target.closest("input, textarea, select, [contenteditable=true]"));

/**
 * Escape steps out a level, as Framer and Figma do: a nested layer selects
 * its parent, a root layer clears the selection. Only with nothing
 * selected does Escape reach the dialog and close the builder.
 */
export const escapeSelection = (
  event: KeyboardEvent<HTMLElement>,
  editor: Editor
) => {
  if (event.key !== "Escape" || !editor.selected || typing(event.target)) {
    return false;
  }
  event.preventDefault();
  editor.setSelected(parentOf(editor.all, editor.selected)?.id ?? null);
  return true;
};

/** ⌘] and ⌘[ step paint order; with ⇧ or ⌥ they go all the way. */
const restackKeys: Record<string, ["front" | "forward", "back" | "backward"]> =
  {
    false: ["forward", "backward"],
    true: ["front", "back"],
  };

const restack = (event: KeyboardEvent<HTMLElement>, editor: Editor) => {
  const { element, elements } = editor;
  if (!(element && elements.some((el) => el.id === element.id))) {
    return;
  }
  const [up, down] = restackKeys[String(event.altKey || event.shiftKey)] ?? [];
  const to = keyName(event) === "]" ? up : down;
  if (to) {
    editor.reorderLayers(restacked(elements, element.id, to));
  }
};

const COPIES = new Set(["c", "x"]);

/** ⌘ shortcuts that act on the selected layers. */
const selectionShortcuts: Record<
  string,
  (editor: Editor, event: KeyboardEvent<HTMLElement>) => void
> = {
  "[": (editor, event) => restack(event, editor),
  "]": (editor, event) => restack(event, editor),
  c: (editor) => editor.copySelected(),
  d: (editor) => editor.duplicateSelected(),
  g: (editor, event) => {
    if (event.shiftKey) {
      editor.ungroupSelected();
    } else if (editor.canGroup) {
      editor.groupSelected();
    }
  },
  x: (editor) => {
    editor.copySelected();
    editor.removeSelected();
  },
};

/** Enter goes into a group or a slot; ⇧Enter comes back out. */
const enterShortcut = (event: KeyboardEvent<HTMLElement>, editor: Editor) => {
  const { element } = editor;
  if (!element) {
    return;
  }
  const next = event.shiftKey
    ? parentOf(editor.all, element.id)?.id
    : firstChildOf(element);
  if (next) {
    event.preventDefault();
    editor.setSelected(next);
  }
};

/**
 * The canvas's keys, unless a field has them: ⌘A selects every layer,
 * Delete removes the selection, ⌘C, ⌘X, ⌘V and ⌘D copy, cut, paste and
 * duplicate, ⌘G and ⇧⌘G group and ungroup, ⌘] and ⌘[ restack (⇧ or ⌥
 * for front and back), and Enter
 * and ⇧Enter move into and out of groups.
 */
export const canvasShortcut = (
  event: KeyboardEvent<HTMLElement>,
  editor: Editor
) => {
  if (typing(event.target)) {
    return;
  }
  const command = event.metaKey || event.ctrlKey;
  if (command && keyName(event) === "a") {
    event.preventDefault();
    editor.selectMany(editor.elements.map((el) => el.id));
    return;
  }
  // ⌘V is the paste event's (usePagePaste.ts): it may hold HTML.
  if (command && keyName(event) === "v") {
    return;
  }
  if (!editor.selected) {
    return;
  }
  if (!command && (event.key === "Delete" || event.key === "Backspace")) {
    event.preventDefault();
    editor.removeSelected();
    return;
  }
  if (!command && event.key === "Enter") {
    enterShortcut(event, editor);
    return;
  }
  const action = command ? selectionShortcuts[keyName(event)] : undefined;
  if (action) {
    // ⌘C and ⌘X go on to the copy and cut events, which mark the clipboard
    // as the builder's own layers (usePagePaste.ts).
    if (!COPIES.has(keyName(event))) {
      event.preventDefault();
    }
    action(editor, event);
  }
};
