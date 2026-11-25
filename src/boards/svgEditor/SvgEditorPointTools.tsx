import { Button } from "@/components/ui/button";
import type { SvgEditorEngine } from "./engine";
import { canJoin, joinPoints, splitAtPoints } from "./splitJoin";

/**
 * The Bézier point actions, on the tool bar while the Points tool is in use
 * and points are picked: cut the path there (C), or join two ends (⌘J).
 */
export function SvgEditorPointTools({
  engine,
  points,
  tool,
}: {
  engine: SvgEditorEngine | null;
  points: number;
  tool: string;
}) {
  if (!engine || tool !== "direct" || points === 0) {
    return null;
  }
  const joinable = canJoin(engine);
  return (
    <>
      <Button
        onClick={() => splitAtPoints(engine)}
        size="xs"
        title="Cut the path at the selected points (C)"
        variant="ghost"
      >
        Split
      </Button>
      <Button
        disabled={!joinable}
        onClick={() => joinPoints(engine)}
        size="xs"
        title={
          joinable
            ? "Join the two end points (⌘J)"
            : "Select two end points of open paths to join them"
        }
        variant="ghost"
      >
        Join
      </Button>
    </>
  );
}
