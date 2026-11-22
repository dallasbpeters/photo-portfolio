import { ListItem } from "../kit/ListItem";
import "./SurfaceGallery.css";

/** ListItem: as a button, as static text, and without icon or rule. */
export function ListItemGallery() {
  return (
    <section
      aria-labelledby="list-item-gallery-title"
      className="surface-gallery"
    >
      <h2 className="surface-gallery__title" id="list-item-gallery-title">
        List Item
      </h2>

      <ul className="surface-gallery__grid">
        <li className="surface-gallery__cell">
          <ListItem
            label="Table 4.1"
            onSelect={() => undefined}
            variant="default"
          >
            List item text content
          </ListItem>
          <span className="surface-gallery__label">
            variant="default", selectable
          </span>
        </li>
        <li className="surface-gallery__cell">
          <ListItem label="Table 4.2">List item text content</ListItem>
          <span className="surface-gallery__label">static label</span>
        </li>
        <li className="surface-gallery__cell">
          <ListItem divider={false} icon={null} label="Figure 2">
            No icon, no rule
          </ListItem>
          <span className="surface-gallery__label">
            icon=null, divider=false
          </span>
        </li>
      </ul>
    </section>
  );
}
