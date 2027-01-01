import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { holdLayers } from "../../../../config/frameMembership";
import type { BoardItem } from "../../../../types";
import { CreativeEditor } from "../../../creative/CreativeEditor";
import { markDesigned } from "../../../geometry/frameLock";
import { ModelsProvider } from "../../../ModelsContext";
import { SvgEditorHost } from "../../../svgEditor/SvgEditorHost";
import type { MadeCover } from "../madeCovers";
import { type Themes, useThemesHere } from "./useThemes";
import "../../../components/ComponentEditorHost.css";

/**
 * A cover in the Canvas's frame editor: every word, shape and picture on it
 * is a layer to type in, move or restyle. Closing it draws the cover again.
 */
function Editor({ cover, themes }: { cover: MadeCover; themes: Themes }) {
  const { keepEdit, layersOf, setEditing } = themes;
  const [first] = useState<BoardItem[]>(() => {
    const items = layersOf(cover);
    const frameId = items.find((item) => item.kind === "frame")?.id ?? "";
    // Held by the frame from the start: a theme's shapes may run past its
    // edge, and one whose middle is outside would not be in it by position.
    return items.map((item) =>
      item.kind === "frame"
        ? item
        : { ...item, config: { ...item.config, frame: frameId } }
    );
  });
  const [items, setItems] = useState(first);
  const [busy, setBusy] = useState(false);
  const frameId = items.find((item) => item.kind === "frame")?.id ?? "";

  const close = async () => {
    if (busy) {
      return;
    }
    if (items === first) {
      setEditing(null);
      return;
    }
    setBusy(true);
    try {
      await keepEdit(cover, items, frameId);
      setEditing(null);
    } catch (e) {
      // Still open, so nothing typed is lost.
      toast.error(e instanceof Error ? e.message : "Couldn't save the cover");
      setBusy(false);
    }
  };

  return (
    <ModelsProvider>
      <div className="component-screen" data-surface="board">
        <CreativeEditor
          frameId={frameId}
          items={items}
          onChange={(next) =>
            setItems(holdLayers(items, markDesigned(next, frameId), frameId))
          }
          onClose={() => void close()}
          ownsItems
        />
      </div>
      <SvgEditorHost items={items} />
    </ModelsProvider>
  );
}

/** Over everything, once a cover is picked to edit and its type is loaded. */
export function ThemeEditor() {
  const themes = useThemesHere();
  const cover = themes?.editing ?? null;
  const ready = Boolean(cover?.design?.edited || themes?.brand);
  useEffect(() => {
    if (cover && !cover.design) {
      themes?.setEditing(null);
    }
  }, [cover, themes]);
  return themes && cover?.design && ready
    ? createPortal(
        <Editor cover={cover} key={cover.url} themes={themes} />,
        document.body
      )
    : null;
}
