import { createContext } from "react";

export function pageSaveLabel(stale: boolean, saving: boolean, dirty: boolean) {
  if (stale) {
    return "Saving paused · board changed elsewhere";
  }
  if (saving) {
    return "Saving…";
  }
  return dirty ? "Unsaved changes" : "Saved";
}

export const PageSaveContext = createContext<ReturnType<
  typeof pageSaveLabel
> | null>(null);
