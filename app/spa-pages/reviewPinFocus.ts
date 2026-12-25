import type { MouseEvent } from "react";

const reducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Brings a pin into view on its screenshot.
 *
 * Beside its notes a tall capture scrolls in a pane of its own, and so does
 * a phone's. That pane is scrolled to put the pin in its middle, rather than
 * asking the browser to centre the pin: it would scroll the window as well,
 * and the note just clicked would slide out from under the pointer.
 *
 * Where the picture is not a pane (a short capture, or a narrow window with
 * the notes underneath) the page moves just far enough to show the pin.
 */
export function showPinOnPicture(pin: HTMLElement): void {
  const behavior = reducedMotion() ? "auto" : "smooth";
  const pane = pin.closest<HTMLElement>(".review-page__figure");
  if (pane && pane.scrollHeight > pane.clientHeight) {
    pane.scrollTo({
      behavior,
      top: pin.offsetTop - pane.clientHeight / 2,
    });
    pane.scrollIntoView({ behavior, block: "nearest" });
    return;
  }
  pin.scrollIntoView({ behavior, block: "nearest" });
}

/** Brings a note to the top of the window, level with the screenshot. */
export function showNoteInList(note: HTMLElement): void {
  note.scrollIntoView({
    behavior: reducedMotion() ? "auto" : "smooth",
    block: "start",
  });
}

const OWN_CONTROLS =
  "a, button, input, select, textarea, label, summary, .review-page__concept, .note-response";

/**
 * A click inside a note that was meant for something in it: a link, a
 * control in a concept preview, or the end of a drag to select its text.
 */
export function isClickInsideNote(event: MouseEvent<HTMLElement>): boolean {
  const target = event.target as Element;
  return (
    target.closest(OWN_CONTROLS) !== null ||
    window.getSelection()?.isCollapsed === false
  );
}
