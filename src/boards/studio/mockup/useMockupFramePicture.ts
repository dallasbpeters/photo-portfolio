import { type RefObject, useEffect, useState } from "react";
import type { BoardItem, BoardWire } from "../../../types";
import { mockupPictureOf, warnMissing } from "./mockupSource";
import { MOCKUP_TOOL_ID } from "./settings";

/**
 * The selected frame, drawn fresh, while the Mockup Studio is open.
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
  const frameId =
    studio === MOCKUP_TOOL_ID && selected?.kind === "frame"
      ? selected.id
      : null;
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
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [frameId, items, wires]);
  return picture && picture.id === frameId ? picture.url : null;
};
