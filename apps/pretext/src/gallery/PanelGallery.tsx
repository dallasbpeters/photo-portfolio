import { PANEL_VARIANTS, Panel, type PanelVariant } from "../kit/Panel";
import "./SurfaceGallery.css";

const LABELS: Record<PanelVariant, string> = {
  primary: "Primary",
  workspace: "Workspace Panel",
};

/** Every Panel variant: full, collapsed, and without a toggle. */
export function PanelGallery() {
  return (
    <section aria-labelledby="panel-gallery-title" className="surface-gallery">
      <h2 className="surface-gallery__title" id="panel-gallery-title">
        Panel
      </h2>

      <ul className="surface-gallery__grid">
        {PANEL_VARIANTS.map((variant) => (
          <li className="surface-gallery__cell" key={variant}>
            <div className="surface-gallery__panel-frame">
              <Panel
                actionLabel="+ New item"
                count={3}
                progress={{ label: "Review progress", value: 60 }}
                title={LABELS[variant]}
                variant={variant}
              />
            </div>
            <span className="surface-gallery__label">variant="{variant}"</span>
          </li>
        ))}
        {PANEL_VARIANTS.map((variant) => (
          <li className="surface-gallery__cell" key={`${variant}-closed`}>
            <div className="surface-gallery__panel-frame">
              <Panel
                defaultOpen={false}
                title={LABELS[variant]}
                variant={variant}
              />
            </div>
            <span className="surface-gallery__label">{variant}, collapsed</span>
          </li>
        ))}
        <li className="surface-gallery__cell">
          <Panel collapsible={false} title="Notes" variant="workspace">
            Panel body content, without a progress bar or toggle.
          </Panel>
          <span className="surface-gallery__label">
            workspace, collapsible=false
          </span>
        </li>
      </ul>
    </section>
  );
}
