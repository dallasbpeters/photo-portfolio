import { lazy, type ReactNode, Suspense, useState } from "react";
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
  const screen =
    target && kit ? (
      <Suspense fallback={null}>
        <FrameDesignScreen
          boardId={target.boardId}
          frameId={target.frameId}
          kit={kit}
          onClose={() => setTarget(null)}
          onSaved={() => onSaved?.(target)}
        />
      </Suspense>
    ) : null;
  return { open: setTarget, screen };
};
