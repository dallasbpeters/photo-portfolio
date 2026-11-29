import { type CSSProperties, useMemo } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import { nodePortsOf } from "../../../config/componentNodes.js";
import { nodeStyleVars } from "../../../config/nodeStyle.js";
import { paletteProperties } from "../../../config/paletteBinding.js";
import {
  type BrandComponent,
  instanceOf,
  newInstance,
} from "../../boards/components/model";
import { KitNodeView } from "../../boards/components/slots/KitNodeView";
import "../../boards/BoardItemView.css";
import "../../boards/itemBodies.css";
import "./KitNodePreview.css";

/**
 * A Note, Image or Drawing component drawn as the board draws it: a node in
 * the kit's Node styles, not its layers. The board ignores a node's layers,
 * so a card that showed them would show a design that is never used.
 */

const SIZE = { height: 150, width: 220 };

export function KitNodePreview({
  brandDoc,
  component,
}: {
  brandDoc: BrandKitDoc;
  component: BrandComponent;
}) {
  const item = useMemo(
    () => ({
      ...newInstance(component, { x: 0, y: 0 }, []),
      ...SIZE,
      config: { component: component.id, ports: nodePortsOf(component) },
      id: `preview-${component.id}`,
    }),
    [component]
  );
  const instance = instanceOf(item);
  if (!instance) {
    return null;
  }
  return (
    <div
      className="kit-node-preview"
      data-surface="board"
      style={
        {
          ...paletteProperties(brandDoc.palette),
          ...nodeStyleVars(brandDoc.nodeStyle),
        } as CSSProperties
      }
    >
      <div
        className="board-item board-item--fixed board-item--node kit-node-preview__node"
        style={SIZE}
      >
        <KitNodeView component={component} instance={instance} item={item} />
      </div>
    </div>
  );
}
