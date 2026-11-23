import paper from "paper";
import type { SvgEditorEngine } from "./engine";
import { MASK_PREFIX } from "./svgMasks";

/**
 * The layers of the group being worked in, top of the stack first. A click
 * selects (Shift adds), the eye hides or shows, a double-click on a group
 * goes inside it. The path above says where you are; a step in it goes
 * back out to that level.
 */

const kindOf = (item: paper.Item): string => {
  if (item.name?.startsWith(MASK_PREFIX)) {
    return "Masked group";
  }
  if (item instanceof paper.Group) {
    return item.clipped ? "Clip group" : "Group";
  }
  if (item instanceof paper.CompoundPath) {
    return "Compound path";
  }
  if (item instanceof paper.Path) {
    return "Path";
  }
  if (item instanceof paper.PointText) {
    return "Text";
  }
  if (item instanceof paper.Raster) {
    return "Image";
  }
  return "Item";
};

const labelOf = (item: paper.Item): string => {
  const name = item.name?.startsWith(MASK_PREFIX) ? "" : item.name;
  if (item instanceof paper.PointText && item.content) {
    return item.content.slice(0, 24);
  }
  return name || kindOf(item);
};

const swatchOf = (item: paper.Item): string | undefined => {
  const shape =
    item instanceof paper.Group
      ? item.getItem({
          match: (child: paper.Item) =>
            !(child instanceof paper.Group) && Boolean(child.fillColor),
        })
      : item;
  return shape?.fillColor?.toCSS(true) ?? undefined;
};

export function SvgEditorLayers({ engine }: { engine: SvgEditorEngine }) {
  const items = [...engine.root.children].reverse();
  const { path } = engine;
  return (
    <div className="svg-editor-layers">
      <nav aria-label="Where you are" className="svg-editor-layers__path">
        <button
          className="svg-editor-layers__crumb"
          disabled={path.length === 0}
          onClick={() => engine.exitTo(0)}
          type="button"
        >
          Document
        </button>
        {path.map((group, i) => (
          <button
            className="svg-editor-layers__crumb"
            disabled={i === path.length - 1}
            key={group.id}
            onClick={() => engine.exitTo(i + 1)}
            type="button"
          >
            › {labelOf(group)}
          </button>
        ))}
      </nav>
      <ul aria-label="Layers" className="svg-editor-layers__list">
        {items.map((item) => (
          <li
            className="svg-editor-layers__row"
            data-hidden={item.visible ? undefined : ""}
            data-selected={item.selected ? "" : undefined}
            key={item.id}
          >
            <button
              aria-label={item.visible ? "Hide" : "Show"}
              className="svg-editor-layers__eye"
              onClick={() => {
                engine.checkpoint();
                item.visible = !item.visible;
                engine.notify();
              }}
              type="button"
            >
              {item.visible ? "●" : "○"}
            </button>
            <span
              aria-hidden="true"
              className="svg-editor-layers__swatch"
              style={{ background: swatchOf(item) ?? "transparent" }}
            />
            <button
              className="svg-editor-layers__name"
              onClick={(event) => engine.select(item, event.shiftKey)}
              onDoubleClick={() => engine.enter(item)}
              title={
                item instanceof paper.Group
                  ? "Double-click to work inside this group"
                  : undefined
              }
              type="button"
            >
              {labelOf(item)}
              {item instanceof paper.Group ? (
                <span className="svg-editor-layers__count">
                  {item.children.length}
                </span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
