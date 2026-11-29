import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  instancePortsOf,
  nodePortsOf,
  samePorts,
  slotsOf,
} from "../../../../config/componentNodes";
import type { BoardItem } from "../../../types";
import {
  type BrandComponent,
  type ComponentProp,
  type Instance,
  propValue,
} from "../model";
import { DropSlot } from "./DropSlot";
import { EditSlot } from "./EditSlot";
import { SketchSlot } from "./SketchSlot";
import { FILL } from "./slotBox";
import "../../nodes/OpNodeView.css";
import "./KitNodeView.css";

/**
 * A Note, Image or Drawing node, drawn as a node: the same title bar, body,
 * type and colors as every other node, from the brand kit's Node styles
 * (config/nodeStyle.ts). The kit component supplies its name and its slots —
 * what is typed, dropped or drawn — and nothing of the look, so these nodes
 * and the AI nodes beside them are one family on the board.
 */

/** The block's size in pixels, for a drawing pad that measures its marks. */
const useSize = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ height: 1, width: 1 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const read = () =>
      setSize({
        height: Math.max(1, el.clientHeight),
        width: Math.max(1, el.clientWidth),
      });
    const observer = new ResizeObserver(read);
    observer.observe(el);
    read();
    return () => observer.disconnect();
  }, []);
  return { ref, size };
};

function PictureBlock({
  editable,
  onCommit,
  prop,
  sketch,
  url,
}: {
  editable: boolean;
  onCommit: (value: string) => void;
  prop: ComponentProp;
  sketch: boolean;
  /** This copy's own picture, or null for none yet. */
  url: string | null;
}) {
  const { ref, size } = useSize();
  const [pen, setPen] = useState("#16181d");
  // The pen draws in the node's text color, read as a real value for the SVG.
  useEffect(() => {
    if (ref.current) {
      setPen(getComputedStyle(ref.current).color || "#16181d");
    }
  }, [ref]);
  // The picture's own size, read once it loads, so the img keeps its ratio.
  const [natural, setNatural] = useState<{
    height: number;
    width: number;
  } | null>(null);
  useEffect(() => {
    setNatural(null);
    if (!url) {
      return;
    }
    const probe = new Image();
    probe.onload = () =>
      setNatural({ height: probe.naturalHeight, width: probe.naturalWidth });
    probe.src = url;
    return () => {
      probe.onload = null;
    };
  }, [url]);
  return (
    <div className="kit-node__slot kit-node__slot--fill" ref={ref}>
      {url ? (
        <img
          alt={prop.name}
          className="kit-node__picture"
          height={natural?.height}
          src={url}
          width={natural?.width}
        />
      ) : (
        <span className="kit-node__hint">
          {sketch ? "Double-click to draw" : "Drop a picture"}
        </span>
      )}
      {editable && sketch ? (
        <SketchSlot
          box={FILL}
          color={pen}
          label={prop.name}
          onCommit={onCommit}
          size={size}
          under={url}
        />
      ) : null}
      {editable && !sketch ? (
        <DropSlot box={FILL} label={prop.name} onCommit={onCommit} />
      ) : null}
    </div>
  );
}

export function KitNodeView({
  component,
  instance,
  item,
  onConfigChange,
}: {
  component: BrandComponent;
  instance: Instance;
  item: BoardItem;
  /** Absent on a board that cannot be changed: drawn, not edited. */
  onConfigChange?: (config: Record<string, unknown>) => void;
}) {
  // The copy's port snapshot follows the kit: a slot made a port (or not)
  // there changes what wires can leave this copy. Written only on a change.
  const wanted = nodePortsOf(component);
  const stale = !samePorts(wanted, instancePortsOf(item.config));
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the snapshot goes stale, not on every config write
  useEffect(() => {
    if (stale && onConfigChange) {
      onConfigChange({ ...item.config, ports: wanted });
    }
  }, [stale]);

  const set = (prop: ComponentProp, value: string) =>
    onConfigChange?.({
      ...item.config,
      props: { ...instance.props, [prop.id]: value },
    });
  const editable = Boolean(onConfigChange);

  return (
    <div className="op-node-view kit-node">
      <header className="op-node-view__header">
        <div className="op-node-view__heading">
          <span className="op-node-view__title">{component.name}</span>
        </div>
      </header>
      <div className="op-node-view__body kit-node__body">
        {(slotsOf(component) as ComponentProp[]).map((prop) => {
          const own = instance.props[prop.id] ?? null;
          const commit = (value: string) => set(prop, value);
          if (prop.slot === "edit") {
            const words = propValue(component, prop, instance.props);
            return (
              <div
                className="kit-node__slot kit-node__slot--text"
                key={prop.id}
              >
                <p
                  className={`kit-node__text ${own ? "" : "kit-node__text--placeholder"}`}
                >
                  {words || "Double-click to write"}
                </p>
                {editable ? (
                  <EditSlot
                    box={FILL}
                    label={prop.name}
                    onCommit={commit}
                    value={own ?? ""}
                  />
                ) : null}
              </div>
            );
          }
          return (
            <PictureBlock
              editable={editable}
              key={prop.id}
              onCommit={commit}
              prop={prop}
              sketch={prop.slot === "sketch"}
              url={own}
            />
          );
        })}
      </div>
    </div>
  );
}
