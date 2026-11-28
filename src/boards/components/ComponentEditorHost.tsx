import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BLANK_ITEM } from "../../components/admin/boardEditor/placement";
import type { BoardItem } from "../../types";
import { CreativeEditor } from "../creative/CreativeEditor";
import { newItemId } from "../io/newItemId";
import {
  type ComponentEditorRequest,
  onOpenComponentEditor,
  setComponentScreenOpen,
} from "./componentEditorEvents";
import { newInstance } from "./model";
import { componentById } from "./store";
import "./ComponentEditorHost.css";

/**
 * A component in an editor screen of its own, over everything, as the SVG
 * editor is: the frame editor on an artboard that holds only this component,
 * opened for editing, so its layers, auto layouts and properties are worked
 * on without the frame it was placed in around them. Done saves it (every
 * copy follows) and closes the screen; Cancel closes it unchanged.
 */

/** Room round the component on its artboard, for an auto layout to grow. */
const ROOM = 120;

const workspaceFor = (componentId: string) => {
  const component = componentById(componentId);
  if (!component) {
    return null;
  }
  // A component with its canvas set opens on exactly that canvas; any
  // other gets room round it, for an auto layout to grow into.
  const sized = component.placement.canvas === 1;
  const room = sized ? 0 : ROOM;
  const frame: BoardItem = {
    ...BLANK_ITEM,
    body: component.name,
    config: { designed: true, ...(sized ? { canvas: true } : {}) },
    height: component.height + room * 2,
    id: newItemId(),
    kind: "frame",
    width: component.width + room * 2,
    x: 0,
    y: 0,
    z: 0,
  } as BoardItem;
  const copy = { ...newInstance(component, { x: room, y: room }, []), z: 1 };
  return { copyId: copy.id, frameId: frame.id, items: [frame, copy] };
};

function ComponentScreen({
  onClose,
  request,
}: {
  onClose: () => void;
  request: ComponentEditorRequest;
}) {
  const [space] = useState(() => workspaceFor(request.componentId));
  const [items, setItems] = useState<BoardItem[]>(space?.items ?? []);
  useEffect(() => {
    setComponentScreenOpen(true);
    return () => setComponentScreenOpen(false);
  }, []);
  if (!space) {
    return null;
  }
  return (
    <div className="component-screen" data-surface="board">
      <CreativeEditor
        componentScreen={space.copyId}
        frameId={space.frameId}
        items={items}
        onChange={setItems}
        onClose={onClose}
      />
    </div>
  );
}

export function ComponentEditorHost() {
  const [open, setOpen] = useState<ComponentEditorRequest | null>(null);
  useEffect(() => onOpenComponentEditor(setOpen), []);
  if (!open) {
    return null;
  }
  return createPortal(
    <ComponentScreen
      key={open.componentId}
      onClose={() => setOpen(null)}
      request={open}
    />,
    document.body
  );
}
