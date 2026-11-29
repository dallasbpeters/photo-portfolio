import Link02Icon from "@hugeicons-pro/core-stroke-sharp/Link02Icon";
import Link04Icon from "@hugeicons-pro/core-stroke-sharp/Link04Icon";
import ScissorIcon from "@hugeicons-pro/core-stroke-sharp/ScissorIcon";
import Unlink02Icon from "@hugeicons-pro/core-stroke-sharp/Unlink02Icon";
import type { SvgEditorEngine } from "./engine";
import { setHandleMode, useHandleMode } from "./handleMode";
import { IconAction } from "./SvgEditorKit";
import { canJoin, joinPoints, splitAtPoints } from "./splitJoin";

/**
 * The Points tool's own controls, on the tool bar while it is in use: how a
 * point's two Bézier handles move (together or one at a time), and, with
 * points picked, cut the path there (C) or join two ends (⌘J).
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
  const mode = useHandleMode();
  if (!engine || tool !== "direct") {
    return null;
  }
  const together = mode === "together";
  const joinable = canJoin(engine);
  return (
    <>
      <IconAction
        icon={together ? Link02Icon : Unlink02Icon}
        label={
          together
            ? "Handles move together, keeping the curve smooth (Alt for one drag: alone)"
            : "Handles move one at a time, for a corner (Alt for one drag: together)"
        }
        onClick={() => setHandleMode(together ? "independent" : "together")}
        pressed={together}
      />
      {points > 0 ? (
        <>
          <IconAction
            icon={ScissorIcon}
            label="Split the path at the selected points (C)"
            onClick={() => splitAtPoints(engine)}
          />
          <IconAction
            disabled={!joinable}
            icon={Link04Icon}
            label={
              joinable
                ? "Join the two end points (⌘J)"
                : "Select two end points of open paths to join them"
            }
            onClick={() => joinPoints(engine)}
          />
        </>
      ) : null}
    </>
  );
}
