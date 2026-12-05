import { Plus, X } from "lucide-react";
import type { StoryChapter } from "../../../config/pageStory.js";
import { SortableList } from "../../components/admin/SortableList";
import "./StoryChapterList.css";

/**
 * The Story's chapters, in their order on the page: pick one to edit it
 * below, drag its handle (or use the arrow keys on it) to move it, remove it,
 * or add a new one at the end.
 */
export function StoryChapterList({
  canAdd,
  chapters,
  label,
  onAdd,
  onRemove,
  onReorder,
  onSelect,
  selected,
}: {
  canAdd: boolean;
  chapters: StoryChapter[];
  /** A chapter's name in the list: its heading, or its particle shape. */
  label: (chapter: StoryChapter) => string;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onReorder: (ids: string[]) => void;
  onSelect: (id: string) => void;
  selected: string;
}) {
  return (
    <div className="story-chapters">
      <span className="story-chapters__title">
        Chapters, in page order (drag to sort)
      </span>
      <SortableList itemLabel={label} items={chapters} onReorder={onReorder}>
        {(chapter, { handle }) => {
          const n = chapters.findIndex((c) => c.id === chapter.id) + 1;
          return (
            <div
              className="story-chapters__row"
              data-selected={chapter.id === selected || undefined}
            >
              {handle}
              <button
                aria-pressed={chapter.id === selected}
                className="story-chapters__pick"
                onClick={() => onSelect(chapter.id)}
                type="button"
              >
                <span className="story-chapters__n">{n}</span>
                {label(chapter)}
              </button>
              <button
                aria-label={`Remove ${label(chapter)}`}
                className="story-chapters__remove"
                disabled={chapters.length <= 1}
                onClick={() => onRemove(chapter.id)}
                type="button"
              >
                <X aria-hidden size={13} />
              </button>
            </div>
          );
        }}
      </SortableList>
      <button
        className="page-builder__button story-chapters__add"
        disabled={!canAdd}
        onClick={onAdd}
        type="button"
      >
        <Plus aria-hidden size={13} /> Add chapter
      </button>
    </div>
  );
}
