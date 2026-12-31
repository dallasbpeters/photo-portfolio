import type { KitMotion } from "../../config/kitMotion";
import { GuideRive } from "./GuideRive";
import "./GuideMotion.css";

/**
 * The kit's motion. A Rive file plays here; anything else plays in a frame
 * from the page that builds it, so the guide shows the live version rather
 * than a copy.
 */
export function MotionSection({ motion }: { motion: KitMotion[] }) {
  return (
    <div className="guide-motion">
      {motion.map((m) => (
        <figure
          className={
            m.rive
              ? "guide-motion__item"
              : "guide-motion__item guide-motion__item--page"
          }
          key={m.id}
        >
          {m.rive ? (
            <GuideRive motion={m} rive={m.rive} />
          ) : (
            <iframe
              className="guide-motion__frame"
              loading="lazy"
              sandbox="allow-scripts allow-same-origin"
              src={m.url}
              style={{ height: m.height }}
              title={m.label || "Brand motion"}
            />
          )}
          {m.label || m.note ? (
            <figcaption className="guide-motion__caption">
              {m.label ? (
                <span className="guide-motion__name">{m.label}</span>
              ) : null}
              {m.note ? <span>{m.note}</span> : null}
            </figcaption>
          ) : null}
        </figure>
      ))}
    </div>
  );
}
