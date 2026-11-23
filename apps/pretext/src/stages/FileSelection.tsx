import ArrowRight02Icon from "@hugeicons-pro/core-stroke-sharp/ArrowRight02Icon";
import Delete02Icon from "@hugeicons-pro/core-stroke-sharp/Delete02Icon";
import RefreshIcon from "@hugeicons-pro/core-stroke-sharp/RefreshIcon";
import { useCallback, useEffect, useState } from "react";
import { Menu } from "../kit/Menu";
import { useToast } from "../kit/Toast";
import { SelectionBar } from "../shell/SelectionBar";
import { Glyph } from "./Glyph";
import { fileSections, type StudyFile } from "./studyData";
import type { UpdateStudy } from "./useStudy";

/**
 * Files picked across every section at once, and what can be done to them
 * together: move them to another section, retry the failed ones, remove
 * them (with an undo). Esc lets go of the selection.
 */

const MAX_BYTES = 50 * 1_048_576;

const files = (n: number) => `${n} ${n === 1 ? "file" : "files"}`;

export function useFileSelection(all: readonly StudyFile[]) {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());
  // Only files that still exist count as selected.
  const selected = all.filter((f) => ids.has(f.id));
  const clear = useCallback(() => setIds(new Set()), []);
  const select = (list: string[], on: boolean) =>
    setIds((was) => {
      const next = new Set(was);
      for (const id of list) {
        if (on) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }
      return next;
    });
  useEffect(() => {
    if (ids.size === 0) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        clear();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ids, clear]);
  return { clear, ids, select, selected };
}

export function FileActions({
  clear,
  selected,
  update,
}: {
  clear: () => void;
  selected: StudyFile[];
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const chosen = new Set(selected.map((f) => f.id));
  const retryable = selected.filter(
    (f) => f.status === "error" && f.size <= MAX_BYTES
  );

  const move = (category: StudyFile["category"], title: string) => {
    update((s) => ({
      ...s,
      files: s.files.map((f) => (chosen.has(f.id) ? { ...f, category } : f)),
    }));
    toast(`Moved ${files(selected.length)} to ${title}.`);
    clear();
  };
  const retry = () => {
    const again = new Set(retryable.map((f) => f.id));
    update((s) => ({
      ...s,
      files: s.files.map((f) =>
        again.has(f.id)
          ? { ...f, detail: "Retrying…", progress: 0, status: "uploading" }
          : f
      ),
    }));
  };
  const remove = () => {
    const gone = selected;
    update((s) => ({ ...s, files: s.files.filter((f) => !chosen.has(f.id)) }));
    clear();
    toast(`Removed ${files(gone.length)}.`, {
      actionLabel: "Undo",
      onAction: () => update((s) => ({ ...s, files: [...s.files, ...gone] })),
    });
  };

  // Moving is offered to the sections the selection isn't all in already.
  const targets = fileSections.filter((section) =>
    selected.some((f) => f.category !== section.id)
  );

  return (
    <SelectionBar count={selected.length} noun="file" onClear={clear}>
      {targets.length ? (
        <Menu
          className="selection-bar__action"
          items={targets.map((section) => ({
            id: section.id,
            label: section.title,
            onSelect: () => move(section.id, section.title),
          }))}
        >
          <Glyph icon={ArrowRight02Icon} /> Move to
        </Menu>
      ) : null}
      {retryable.length ? (
        <button className="selection-bar__action" onClick={retry} type="button">
          <Glyph icon={RefreshIcon} /> Retry {retryable.length}
        </button>
      ) : null}
      <button
        className="selection-bar__action selection-bar__action--danger"
        onClick={remove}
        type="button"
      >
        <Glyph icon={Delete02Icon} /> Remove
      </button>
    </SelectionBar>
  );
}
