import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  NODE_ROLE_LABELS,
  nodeRoleOf,
} from "../../../config/componentNodes.js";
import type { BrandComponent } from "../../boards/components/model";
import { rememberComponents } from "../../boards/components/store";
import { NewNodeButtons } from "./KitNodeControls";
import { useKitCanvasComponents } from "./ReviewCanvasComponents";

/**
 * The brand's whiteboard nodes, at the top of Node styles: what it has, and
 * adding a Note, Image or Drawing node in its look. Each is a canvas
 * component underneath, so its layers are changed under Canvas components.
 */
export function KitNodeList({
  brandDoc,
  kitId,
}: {
  brandDoc: BrandKitDoc;
  kitId: string;
}) {
  const { data: components = [], mutate } = useKitCanvasComponents(kitId);
  const nodes = components.filter((c) => nodeRoleOf(c) !== null);
  const saved = (component: BrandComponent) => {
    rememberComponents([component]);
    void mutate((list = []) => [...list, component], { revalidate: false });
  };
  return (
    <section className="kit-node-style__group">
      <h4 className="kit-node-style__heading">Whiteboard nodes</h4>
      {nodes.length > 0 ? (
        <ul className="kit-node-list">
          {nodes.map((node) => {
            const role = nodeRoleOf(node);
            return (
              <li className="kit-node-list__item" key={node.id}>
                <span className="kit-node-list__name">{node.name}</span>
                {role && NODE_ROLE_LABELS[role] !== node.name ? (
                  <span className="kit-node-list__role">
                    {NODE_ROLE_LABELS[role]}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="kit-node-list__empty">
          None yet. Add one: it is placed from a board's insert palette (⌘/).
        </p>
      )}
      <NewNodeButtons
        brandDoc={brandDoc}
        kitId={kitId}
        label="Add"
        onSaved={saved}
      />
    </section>
  );
}
