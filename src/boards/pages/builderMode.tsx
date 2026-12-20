import { useSyncExternalStore } from "react";
import { Segmented } from "../../components/admin/Segmented";

/**
 * The page builder's two modes. Design gives every setting of what is
 * selected: its layout, spacing, size, type, fill and the rest. Content is
 * only what a page says and where it goes: words, pictures, links and what
 * reads the CMS, with nothing of the look to change by accident.
 */

export type BuilderMode = "design" | "content";

const KEY = "page-builder:mode";
const listeners = new Set<() => void>();

const read = (): BuilderMode => {
  try {
    return localStorage.getItem(KEY) === "content" ? "content" : "design";
  } catch {
    // No storage (a private window): design, each time.
    return "design";
  }
};

let mode: BuilderMode = read();

export const setBuilderMode = (next: BuilderMode) => {
  mode = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Kept for this visit only.
  }
  for (const tell of listeners) {
    tell();
  }
};

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
};

export const useBuilderMode = (): BuilderMode =>
  useSyncExternalStore(
    subscribe,
    () => mode,
    () => "design"
  );

/** Design or Content, in the builder's header. */
export function BuilderModeSwitch() {
  const current = useBuilderMode();
  return (
    <Segmented<BuilderMode>
      label="Mode"
      onChange={setBuilderMode}
      options={[
        {
          label: "Design",
          title: "Every setting of what is selected",
          value: "design",
        },
        {
          label: "Content",
          title: "Only words, pictures, links and the CMS",
          value: "content",
        },
      ]}
      value={current}
    />
  );
}
