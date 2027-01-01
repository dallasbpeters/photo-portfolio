import { toast } from "sonner";
import { addressOf } from "../coverFiles";
import type { MadeCover } from "../madeCovers";
import { useThemesHere } from "./useThemes";

/** What can be done with a cover's words: null where it can't be. */
export interface Editing {
  /** Sets a picture in a theme, to write on. */
  addWords: (() => void) | null;
  /** Opens its layers in the frame editor. */
  edit: (() => void) | null;
  /** Puts its words, picture and theme back in the prompt. */
  reuse: (() => void) | null;
}

export const useEditing = (cover: MadeCover | null): Editing => {
  const themes = useThemesHere();
  if (!(themes && cover)) {
    return { addWords: null, edit: null, reuse: null };
  }
  const addWords = async () => {
    try {
      themes.addWords(await addressOf(cover));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't use that cover");
    }
  };
  return cover.design
    ? {
        addWords: null,
        edit: () => themes.setEditing(cover),
        reuse: () => themes.reuse(cover),
      }
    : { addWords: () => void addWords(), edit: null, reuse: null };
};
