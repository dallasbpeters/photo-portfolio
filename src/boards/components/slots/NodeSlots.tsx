import { useEffect } from "react";
import {
  instancePortsOf,
  nodePortsOf,
  nodeRoleOf,
  samePorts,
  slotsOf,
} from "../../../../config/componentNodes";
import type { BoardItem } from "../../../types";
import {
  type BrandComponent,
  type ComponentProp,
  expandInstance,
  innerId,
  instanceOf,
  propValue,
} from "../model";
import { useComponentDefs } from "../store";
import { DropSlot } from "./DropSlot";
import { EditSlot } from "./EditSlot";
import { SketchSlot } from "./SketchSlot";
import { slotBoxOf } from "./slotBox";
import "./NodeSlots.css";

/**
 * The working parts of a kit node, laid over the node as drawn: each slot
 * (config/componentNodes.ts) sits exactly on the layer it sets, so you type
 * on the words, drop on the picture and draw on the drawing.
 *
 * Nothing here draws the node — InstanceView does, from the kit's design.
 * This only catches the gestures and writes the instance's property values,
 * which is what every renderer, export and wire already reads.
 */

/** The pen's color: the kit's own outline on the node, else ink. */
const inkOf = (component: BrandComponent): string => {
  for (const layer of component.layers) {
    const stroke = layer.config?.stroke;
    if (layer.kind === "drawing" && typeof stroke === "string") {
      return stroke.slice(0, 7);
    }
  }
  return "#16181d";
};

export function NodeSlots({
  item,
  onConfigChange,
}: {
  item: BoardItem;
  onConfigChange: (config: Record<string, unknown>) => void;
}) {
  const lookup = useComponentDefs();
  const instance = instanceOf(item);
  const component = instance ? lookup(instance.component) : null;
  // The copy's port snapshot follows the kit: a slot made a port (or not)
  // there changes what wires can leave this copy. Written only on a change.
  const wanted = component ? nodePortsOf(component) : null;
  const stale =
    wanted !== null && !samePorts(wanted, instancePortsOf(item.config));
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the snapshot goes stale, not on every config write
  useEffect(() => {
    if (stale && wanted) {
      onConfigChange({ ...item.config, ports: wanted });
    }
  }, [stale]);
  if (!(instance && component && nodeRoleOf(component))) {
    return null;
  }
  const drawn = expandInstance(item, component);
  const set = (prop: ComponentProp, value: string) =>
    onConfigChange({
      ...item.config,
      props: { ...instance.props, [prop.id]: value },
    });

  return (
    <div className="node-slots">
      {(slotsOf(component) as ComponentProp[]).map((prop) => {
        const layer = drawn.find((l) => l.id === innerId(item.id, prop.lid));
        if (!layer || prop.overridable === false) {
          return null;
        }
        const box = slotBoxOf(item, layer);
        const commit = (value: string) => set(prop, value);
        if (prop.slot === "edit") {
          return (
            <EditSlot
              box={box}
              key={prop.id}
              label={prop.name}
              layer={layer}
              onCommit={commit}
              value={propValue(component, prop, instance.props)}
            />
          );
        }
        if (prop.slot === "drop") {
          return (
            <DropSlot
              box={box}
              key={prop.id}
              label={prop.name}
              onCommit={commit}
            />
          );
        }
        return (
          <SketchSlot
            box={box}
            color={inkOf(component)}
            key={prop.id}
            label={prop.name}
            onCommit={commit}
            size={{ height: layer.height, width: layer.width }}
            // Only a drawing of this copy's own: the kit's placeholder is not
            // a drawing to keep under the marks.
            under={instance.props[prop.id] ?? null}
          />
        );
      })}
    </div>
  );
}
