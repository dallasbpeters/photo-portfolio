import { lazy, type ReactNode, Suspense, useState } from "react";
import { useSWRConfig } from "swr";
import type { BrandKit } from "../../services/brandKitService";
import type { DesignKind } from "./FrameDesignScreen";

/** The frame editor is large: fetched when a design is first opened. */
const FrameDesignScreen = lazy(() =>
  import("./FrameDesignScreen").then((m) => ({ default: m.FrameDesignScreen }))
);

export interface DesignTarget {
  /** A card set's back, when the front opened is paired with one. */
  backFrameId?: string | null;
  boardId: string;
  frameId?: string | null;
  /** A card or letterhead: a missing frame is never swapped for another kind. */
  kind?: DesignKind;
}

/**
 * Every Design button in the client area: opens the design in the frame
 * editor over the page (FrameDesignScreen) instead of going to the canvas.
 * `screen` goes anywhere in the caller's markup; it is portalled over all.
 */
export const useDesignScreen = (
  kit: BrandKit | undefined,
  onSaved?: (target: DesignTarget) => void,
  /** After the screen closes, its last save landed. */
  onClosed?: (target: DesignTarget) => void
): { open: (target: DesignTarget) => void; screen: ReactNode } => {
  const [target, setTarget] = useState<DesignTarget | null>(null);
  const { mutate } = useSWRConfig();
  // The pictures of a design (CanvasDesigns.tsx) read its board once, as
  // ["client-deck", id]. A save changes that board: draw them again.
  const saved = (at: DesignTarget) => {
    // The key alone: fetch again, keeping the old picture until it lands.
    void mutate((key) => Array.isArray(key) && key[0] === "client-deck");
    onSaved?.(at);
  };
  const screen =
    target && kit ? (
      <Suspense fallback={null}>
        <FrameDesignScreen
          backFrameId={target.backFrameId}
          boardId={target.boardId}
          frameId={target.frameId}
          kind={target.kind}
          kit={kit}
          onClose={() => {
            setTarget(null);
            onClosed?.(target);
          }}
          onSaved={() => saved(target)}
        />
      </Suspense>
    ) : null;
  return { open: setTarget, screen };
};
