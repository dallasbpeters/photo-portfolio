/**
 * True while an editor open over everything else owns the keyboard (the SVG
 * editor, marked `data-owns-keys`).
 *
 * The board, the frame editor and a component's editor listen for keys on
 * the window, the frame editor's on the way down so it is heard first. An
 * editor opened over them later is heard after them, so a Delete meant for a
 * shape in the SVG removed the whole SVG from the frame underneath instead.
 * Every key handler below such an editor checks this and stands aside.
 */
export const keysTaken = (): boolean =>
  document.querySelector("[data-owns-keys]") !== null;
