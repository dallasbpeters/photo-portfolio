import { Tooltip, TooltipBubble, TooltipProvider } from "../kit/Tooltip";
import "./StatusGallery.css";

const SIDES = ["top", "right", "bottom", "left"] as const;

/** The tooltip's look on its own, and live tooltips on every side. */
export function TooltipGallery() {
  return (
    <section aria-labelledby="tooltip-gallery-title" className="status-gallery">
      <h2 className="status-gallery__title" id="tooltip-gallery-title">
        Tooltip
      </h2>

      <ul className="status-gallery__grid">
        <li className="status-gallery__cell">
          <TooltipBubble />
          <span className="status-gallery__label">
            variant="primary" (TooltipBubble, always shown)
          </span>
        </li>
        <li className="status-gallery__cell">
          <TooltipBubble>Opens the full text in a new tab</TooltipBubble>
          <span className="status-gallery__label">longer text</span>
        </li>
      </ul>

      <TooltipProvider>
        <ul className="status-gallery__grid">
          {SIDES.map((side) => (
            <li className="status-gallery__cell" key={side}>
              <Tooltip content={`Shown on the ${side}`} side={side}>
                <button className="status-gallery__trigger" type="button">
                  Hover or focus
                </button>
              </Tooltip>
              <span className="status-gallery__label">side="{side}"</span>
            </li>
          ))}
          <li className="status-gallery__cell">
            <Tooltip content="You will not see this" disabled>
              <button className="status-gallery__trigger" type="button">
                Disabled tooltip
              </button>
            </Tooltip>
            <span className="status-gallery__label">disabled</span>
          </li>
        </ul>
      </TooltipProvider>
    </section>
  );
}
