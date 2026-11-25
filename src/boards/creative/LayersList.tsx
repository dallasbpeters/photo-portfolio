import {
  Circle,
  Component as ComponentIcon,
  GripVertical,
  ImageIcon,
  Rows3,
  Square,
  Type,
} from "lucide-react";
import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useRef,
  useState,
} from "react";
import type { BoardItem } from "../../types";
import { instanceOf } from "../components/model";
import { componentById } from "../components/store";
import { isStack } from "../stack/stackCommands";
import { type LayerDrop, type LayerNode, layerTree } from "../stack/stackTree";
import { layerKind } from "./creativeModel";

/** The frame's layers, front first, as a design tool lists them. */

const SHAPE_NAMES: Record<string, string> = {
  arrow: "Arrow",
  brush: "Drawing",
  ellipse: "Ellipse",
  line: "Line",
  pen: "Drawing",
  polygon: "Polygon",
  squircle: "Squircle",
  star: "Star",
  triangle: "Triangle",
  vector: "Outlined text",
};

const labelOf = (item: BoardItem): string => {
  if (isStack(item)) {
    return "Auto layout";
  }
  const kind = layerKind(item);
  if (kind === "text") {
    return (item.body ?? "").split("\n")[0]?.slice(0, 40) || "Text";
  }
  if (kind === "shape") {
    const tool = (item.config as { tool?: string } | null)?.tool ?? "";
    return SHAPE_NAMES[tool] ?? "Rectangle";
  }
  if (kind === "component") {
    const id = instanceOf(item)?.component ?? "";
    return componentById(id)?.name ?? "Component";
  }
  return item.body?.trim() || "Image";
};

const IconFor = ({ item }: { item: BoardItem }) => {
  if (isStack(item)) {
    return <Rows3 size={13} />;
  }
  const kind = layerKind(item);
  if (kind === "text") {
    return <Type size={13} />;
  }
  if (kind === "shape") {
    return (item.config as { tool?: string } | null)?.tool === "ellipse" ? (
      <Circle size={13} />
    ) : (
      <Square size={13} />
    );
  }
  if (kind === "component") {
    return <ComponentIcon size={13} />;
  }
  return <ImageIcon size={13} />;
};

/** How far a press must travel before it is a drag rather than a click. */
const DRAG_PX = 4;
/** On a stack's row, the part above this share drops beside it, not into it. */
const INTO_FROM = 0.3;

interface ListDrag {
  /** Where the dragged layers would land. */
  drop: LayerDrop;
  /** The layers being moved: the pressed one, or the whole selection. */
  ids: string[];
  moved: boolean;
  startY: number;
}

/** The tree as the rows it draws, each with its depth. */
const rowsOf = (nodes: LayerNode[]): LayerNode[] =>
  nodes.flatMap((node) => [node, ...rowsOf(node.children)]);

/** The class a row's item takes while a drop is aimed at it. */
const dropClassFor = (drop: LayerDrop | undefined, id: string) => {
  if (!drop || drop.kind === "end" || drop.id !== id) {
    return;
  }
  if (drop.kind === "into") {
    return "creative__layer-drop creative__layer-drop--into";
  }
  return drop.kind === "after"
    ? "creative__layer-drop creative__layer-drop--after"
    : "creative__layer-drop";
};

export function LayersList({
  layers,
  onDrop,
  onSelect,
  selectedIds,
}: {
  layers: BoardItem[];
  /** Moves the dragged layers: beside a row, into a stack, or to the back. */
  onDrop: (ids: string[], drop: LayerDrop) => void;
  /** Shift or ⌘ adds or removes a layer instead of picking only it. */
  onSelect: (id: string, additive: boolean) => void;
  selectedIds: string[];
}) {
  const listRef = useRef<HTMLUListElement>(null);
  const [drag, setDrag] = useState<ListDrag | null>(null);
  // A drag ends in a click on the row it started from; that click is not a pick.
  const justDragged = useRef<boolean>(false);

  if (layers.length === 0) {
    return <p className="creative__hint">Nothing on this frame yet.</p>;
  }
  const rows = rowsOf(layerTree(layers));

  /**
   * The row a pointer is over decides the drop: its upper half lands in front
   * of it, its lower half behind it, and most of a stack's row puts the
   * layers into the stack.
   */
  const dropAt = (y: number): LayerDrop => {
    const els = [...(listRef.current?.querySelectorAll("[data-row]") ?? [])];
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (y > r.bottom) {
        continue;
      }
      const id = el.getAttribute("data-row") ?? "";
      const share = (y - r.top) / Math.max(r.height, 1);
      if (el.hasAttribute("data-stack") && share >= INTO_FROM) {
        return { id, kind: "into" };
      }
      return { id, kind: share < 0.5 ? "before" : "after" };
    }
    return { kind: "end" };
  };

  const press = (e: ReactPointerEvent, id: string) => {
    if (e.button !== 0) {
      return;
    }
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // A pointer the browser doesn't know (synthetic, or already gone).
    }
    setDrag({
      drop: { kind: "end" },
      ids:
        selectedIds.length > 1 && selectedIds.includes(id) ? selectedIds : [id],
      moved: false,
      startY: e.clientY,
    });
  };

  const move = (e: ReactPointerEvent) => {
    if (!drag) {
      return;
    }
    const moved = drag.moved || Math.abs(e.clientY - drag.startY) > DRAG_PX;
    setDrag({ ...drag, drop: dropAt(e.clientY), moved });
  };

  const release = () => {
    if (drag?.moved) {
      justDragged.current = true;
      onDrop(drag.ids, drag.drop);
    }
    setDrag(null);
  };

  const aimed = drag?.moved ? drag.drop : undefined;
  return (
    <ul
      className={
        drag?.moved
          ? "creative__layers creative__layers--dragging"
          : "creative__layers"
      }
      ref={listRef}
    >
      {rows.map(({ depth, item }) => (
        <li
          className={dropClassFor(aimed, item.id)}
          data-row={item.id}
          data-stack={isStack(item) ? "" : undefined}
          key={item.id}
          style={{ "--layer-depth": depth } as CSSProperties}
        >
          <button
            aria-pressed={selectedIds.includes(item.id)}
            className={
              drag?.moved && drag.ids.includes(item.id)
                ? "creative__layer-row creative__layer-row--moving"
                : "creative__layer-row"
            }
            onClick={(e) => {
              if (justDragged.current) {
                justDragged.current = false;
                return;
              }
              onSelect(item.id, e.shiftKey || e.metaKey);
            }}
            onPointerCancel={() => setDrag(null)}
            onPointerDown={(e) => press(e, item.id)}
            onPointerMove={move}
            onPointerUp={release}
            title={
              isStack(item)
                ? "Auto layout · drop layers on it to put them in"
                : "Drag to reorder, or onto an auto layout to put it in"
            }
            type="button"
          >
            <GripVertical
              aria-hidden
              className="creative__layer-grip"
              size={12}
            />
            <IconFor item={item} />
            <span>{labelOf(item)}</span>
          </button>
        </li>
      ))}
      <li
        aria-hidden
        className={
          aimed?.kind === "end"
            ? "creative__layer-drop creative__layer-drop--end"
            : undefined
        }
      />
    </ul>
  );
}
