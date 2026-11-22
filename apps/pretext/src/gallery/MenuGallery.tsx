import { useState } from "react";
import { Menu } from "../kit/Menu";
import "./SurfaceGallery.css";

/** Menu: default items, custom items with a disabled one, and disabled. */
export function MenuGallery() {
  const [chosen, setChosen] = useState("Nothing chosen yet.");
  return (
    <section aria-labelledby="menu-gallery-title" className="surface-gallery">
      <h2 className="surface-gallery__title" id="menu-gallery-title">
        Menu
      </h2>

      <ul className="surface-gallery__row">
        <li className="surface-gallery__cell surface-gallery__cell--start">
          <Menu variant="dropdown" />
          <span className="surface-gallery__label">variant="dropdown"</span>
        </li>
        <li className="surface-gallery__cell surface-gallery__cell--start">
          <Menu
            items={[
              { label: "Rename", onSelect: () => setChosen("Rename") },
              { label: "Duplicate", onSelect: () => setChosen("Duplicate") },
              { disabled: true, label: "Archive" },
              { label: "Delete", onSelect: () => setChosen("Delete") },
            ]}
          >
            Manuscript actions
          </Menu>
          <span className="surface-gallery__label">
            custom items, one disabled
          </span>
        </li>
        <li className="surface-gallery__cell surface-gallery__cell--start">
          <Menu disabled>Disabled</Menu>
          <span className="surface-gallery__label">disabled</span>
        </li>
      </ul>
      <p aria-live="polite" className="surface-gallery__note">
        Chosen: {chosen}
      </p>
    </section>
  );
}
