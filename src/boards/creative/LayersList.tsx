import {
  ChevronRight,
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
import {
  blockOf,
  type LayerDrop,
  type LayerNode,
  layerTree,
} from "../stack/stackTree";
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
const DRAG_PX = 6;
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

/** The tree as the rows it draws, each with its depth: a closed stack's items hidden. */
const rowsOf = (nodes: LayerNode[], open: ReadonlySet<string>): LayerNode[] =>
  nodes.flatMap((node) =>
    open.has(node.item.id) ? [node, ...rowsOf(node.children, open)] : [node]
  );

/** The stacks holding any of these layers, at every level: kept open. */
const holdersOf = (nodes: LayerNode[], ids: ReadonlySet<string>): string[] =>
  nodes.flatMap((node) => {
    const inner = holdersOf(node.children, ids);
    const holds =
      inner.length > 0 || node.children.some((c) => ids.has(c.item.id));
    return holds ? [node.item.id, ...inner] : inner;
  });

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
  // Stacks opened or closed by hand; the rest start closed, unless they hold
  // a selected layer.
  const [shown, setShown] = useState<Record<string, boolean>>({});
  // A drag ends in a click on the row it started from; that click is not a pick.
  const justDragged = useRef<boolean>(false);

  if (layers.length === 0) {
    return <p className="creative__hint">Nothing on this frame yet.</p>;
  }
  const tree = layerTree(layers);
  const holding = new Set(holdersOf(tree, new Set(selectedIds)));
  const open = new Set(
    layers.filter((l) => shown[l.id] ?? holding.has(l.id)).map((l) => l.id)
  );
  const rows = rowsOf(tree, open);
  const toggle = (id: string) =>
    setShown((was) => ({ ...was, [id]: !open.has(id) }));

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
      // Let go over the layers it started from: a click, not a move.
      const own = new Set(drag.ids.flatMap((id) => blockOf(layers, id)));
      const { drop } = drag;
      if (drop.kind !== "end" && own.has(drop.id)) {
        justDragged.current = false;
      } else {
        onDrop(drag.ids, drop);
      }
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
      {rows.map(({ children, depth, item }) => (
        <li
          className={dropClassFor(aimed, item.id)}
          data-row={item.id}
          data-stack={isStack(item) ? "" : undefined}
          key={item.id}
          style={{ "--layer-depth": depth } as CSSProperties}
        >
          {children.length > 0 ? (
            <button
              aria-expanded={open.has(item.id)}
              aria-label={`${open.has(item.id) ? "Close" : "Open"} ${labelOf(item)}`}
              className="creative__layer-fold"
              onClick={() => toggle(item.id)}
              type="button"
            >
              <ChevronRight aria-hidden size={12} />
            </button>
          ) : (
            <span aria-hidden className="creative__layer-fold" />
          )}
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
