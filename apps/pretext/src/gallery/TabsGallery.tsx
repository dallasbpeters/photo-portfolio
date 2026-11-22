import { useState } from "react";
import { Tabs } from "../kit/Tabs";
import "./SurfaceGallery.css";

/** Tabs: plain, with panels, controlled, and with a disabled tab. */
export function TabsGallery() {
  const [value, setValue] = useState("Results");
  return (
    <section aria-labelledby="tabs-gallery-title" className="surface-gallery">
      <h2 className="surface-gallery__title" id="tabs-gallery-title">
        Tabs
      </h2>

      <ul className="surface-gallery__stack">
        <li className="surface-gallery__cell">
          <Tabs variant="primary" />
          <span className="surface-gallery__label">variant="primary"</span>
        </li>
        <li className="surface-gallery__cell">
          <Tabs
            aria-label="Study sections"
            tabs={[
              { label: "Overview", panel: "Study summary.", value: "overview" },
              {
                label: "Settings",
                panel: "Study settings.",
                value: "settings",
              },
              {
                label: "Activity",
                panel: "Recent activity.",
                value: "activity",
              },
            ]}
          />
          <span className="surface-gallery__label">with panels</span>
        </li>
        <li className="surface-gallery__cell">
          <Tabs
            aria-label="Review stage"
            onValueChange={setValue}
            tabs={["Ingestion", "Results", "Evidence"]}
            value={value}
          />
          <span className="surface-gallery__label">controlled: {value}</span>
        </li>
        <li className="surface-gallery__cell">
          <Tabs
            aria-label="Draft"
            tabs={[
              { label: "Draft", value: "draft" },
              { disabled: true, label: "Locked", value: "locked" },
              { label: "History", value: "history" },
            ]}
          />
          <span className="surface-gallery__label">with a disabled tab</span>
        </li>
      </ul>
    </section>
  );
}
