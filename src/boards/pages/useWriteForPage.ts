import { useRef, useState } from "react";
import { toast } from "sonner";
import type { PageContentSection } from "../../../config/pageSections.js";
import type { StoryChapter } from "../../../config/pageStory.js";
import {
  type SectionWords,
  sectionLine,
  withWords,
  wordsOf,
} from "../../../config/sectionWords.js";
import { brandKitsApi } from "../../services/brandKitService";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

/**
 * Writes a section's words for its page (api/_lib/sectionWriter.ts): the
 * brand kit's guidelines, the page's title and the sections around it go to
 * Claude, and the section's words come back in the same order.
 *
 * The answer is applied to the section as it is when it lands, and only if
 * its words are still the ones sent: a change made while Claude wrote wins.
 */
export const useWriteForPage = (editor: Editor) => {
  const [busy, setBusy] = useState(false);
  // The editor as it is when the answer lands, not as it was when asked.
  const latest = useRef(editor);
  latest.current = editor;
  const write = async <S extends SectionWords>(
    target: S,
    around: { after: SectionWords[]; before: SectionWords[] },
    /** Saves the written section: `edit` turns the section as it is now
     * into the written one; `now` is the editor as it is now. */
    apply: (edit: (current: S) => S, now: Editor) => void,
    design = "",
    note = ""
  ) => {
    const words = wordsOf(target);
    const sent = JSON.stringify(words);
    setBusy(true);
    const id = toast.loading("Writing for this page…");
    try {
      const { page } = latest.current;
      const { route } = page;
      const texts = await brandKitsApi.writeSection(page.kitId, {
        after: around.after.map(sectionLine).filter(Boolean),
        before: around.before.map(sectionLine).filter(Boolean),
        design,
        note,
        page: {
          description: route?.description ?? "",
          title: route?.title || page.concept.title || "",
        },
        words,
      });
      apply(
        (current) =>
          JSON.stringify(wordsOf(current)) === sent
            ? withWords(current, texts)
            : current,
        latest.current
      );
      toast.success("Written for this page", { id });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't write it", {
        id,
      });
    } finally {
      setBusy(false);
    }
  };
  return { busy, write };
};

/** Saves a written page section, found by its id in the page as it is now. */
export const intoSection =
  (id: string) =>
  (edit: (current: PageContentSection) => PageContentSection, now: Editor) =>
    now.write({
      ...now.resolved,
      sections: (now.page.sections ?? []).map((s) =>
        s.id === id ? edit(s) : s
      ),
    });

/** Saves a written Story chapter, found by its section's id and its own. */
export const intoChapter =
  (sectionId: string, chapterId: string) =>
  (edit: (current: StoryChapter) => StoryChapter, now: Editor) =>
    now.write({
      ...now.resolved,
      sections: (now.page.sections ?? []).map((s) =>
        s.id === sectionId && s.story
          ? {
              ...s,
              story: {
                ...s.story,
                chapters: s.story.chapters.map((c) =>
                  c.id === chapterId ? edit(c) : c
                ),
              },
            }
          : s
      ),
    });
