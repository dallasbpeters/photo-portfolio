import { Button } from "@/components/ui/button";
import type { SvgEditorEngine } from "./engine";
import { canJoin, joinPoints, splitAtPoints } from "./splitJoin";

/**
 * What can be done with the points picked with the Points tool: cut the
 * path there, or join two end points. Shown only while points are picked.
 */
export function SvgEditorPoints({
  engine,
  points,
}: {
  engine: SvgEditorEngine;
  points: number;
}) {
  if (points === 0) {
    return null;
  }
  const joinable = canJoin(engine);
  return (
    <section className="svg-editor-panel__section">
      <p className="svg-editor-panel__heading">
        {points === 1 ? "1 point" : `${points} points`}
      </p>
      <div className="svg-editor-panel__grid">
        <Button
          onClick={() => splitAtPoints(engine)}
          size="xs"
          title="Cut the path at the selected points (C). A closed shape opens there."
          variant="outline"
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
          variant="outline"
        >
          Join
        </Button>
      </div>
    </section>
  );
}
