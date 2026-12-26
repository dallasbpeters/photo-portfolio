import { lazy, type ReactNode, Suspense, useState } from "react";
import { useSWRConfig } from "swr";
import type { BrandKit } from "../../services/brandKitService";

/** The frame editor is large: fetched when a design is first opened. */
const FrameDesignScreen = lazy(() =>
  import("./FrameDesignScreen").then((m) => ({ default: m.FrameDesignScreen }))
);

export interface DesignTarget {
  boardId: string;
  frameId?: string | null;
}

/**
 * Every Design button in the client area: opens the design in the frame
 * editor over the page (FrameDesignScreen) instead of going to the canvas.
 * `screen` goes anywhere in the caller's markup; it is portalled over all.
 */
export const useDesignScreen = (
  kit: BrandKit | undefined,
  onSaved?: (target: DesignTarget) => void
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
          boardId={target.boardId}
          frameId={target.frameId}
          kit={kit}
          onClose={() => setTarget(null)}
          onSaved={() => saved(target)}
        />
      </Suspense>
    ) : null;
  return { open: setTarget, screen };
};
