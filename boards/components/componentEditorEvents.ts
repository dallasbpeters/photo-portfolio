import { useSyncExternalStore } from "react";

/**
 * Opening a component in its own editor screen (ComponentEditorHost), from
 * wherever a copy of it is: the frame editor's Components panel, a double
 * click on a copy. The same pattern as the SVG editor (svgEditorEvents.ts):
 * the caller asks, the host mounted beside the board answers.
 *
 * Whether the screen is open is kept here too, so a frame editor underneath
 * holds its keyboard shortcuts while it is.
 */

const EVENT = "board-component-editor-open";

export interface ComponentEditorRequest {
  componentId: string;
}

export const openComponentEditor = (request: ComponentEditorRequest) => {
  window.dispatchEvent(
    new CustomEvent<ComponentEditorRequest>(EVENT, { detail: request })
  );
};

export const onOpenComponentEditor = (
  handler: (request: ComponentEditorRequest) => void
): (() => void) => {
  const listener = (e: Event) =>
    handler((e as CustomEvent<ComponentEditorRequest>).detail);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
};

let open = false;
const listeners = new Set<() => void>();

export const setComponentScreenOpen = (next: boolean) => {
  open = next;
  for (const listener of listeners) {
    listener();
  }
};

/** Whether a component's editor screen is open over the board. */
export const useComponentScreenOpen = (): boolean =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => open,
    () => false
  );
