import { type RefObject, useEffect, useState } from "react";
import { toast } from "sonner";
import type { BoardItem, BoardWire } from "../../../types";
import { mockupPictureOf, warnMissing } from "./mockupSource";

/**
 * The selected frame, drawn fresh, while the Studio is open.
 *
 * Whatever tool the Studio was opened on: the panel keeps its own choice of
 * tool, so the Mockup Studio may be picked inside it after opening on
 * another, and it must still have the frame. Asking only when the Studio
 * was opened on the mockups left it with nothing.
 *
 * A frame's stored picture (config.renderUrl) is kept only for frames wired
 * into a node, so it can be from before the last change: a logo added since
 * was not in the mockup. Null for anything that is not a frame.
 */
export const useMockupFramePicture = (
  studio: string | null,
  selected: BoardItem | null | undefined,
  items: RefObject<BoardItem[]>,
  wires: RefObject<BoardWire[]>
): string | null => {
  const [picture, setPicture] = useState<{ id: string; url: string } | null>(
    null
  );
  const frameId = studio && selected?.kind === "frame" ? selected.id : null;
  useEffect(() => {
    const frame = frameId
      ? items.current.find((item) => item.id === frameId)
      : undefined;
    if (!frame) {
      return;
    }
    let gone = false;
    mockupPictureOf(frame, items.current, wires.current)
      .then(({ missing, url }) => {
        if (!(gone || url === null)) {
          setPicture({ id: frame.id, url });
          warnMissing(missing);
        }
      })
      .catch((e) => {
        if (!gone) {
          toast.error(
            e instanceof Error ? e.message : "Couldn't draw that frame"
          );
        }
      });
    return () => {
      gone = true;
    };
  }, [frameId, items, wires]);
  return picture && picture.id === frameId ? picture.url : null;
};
