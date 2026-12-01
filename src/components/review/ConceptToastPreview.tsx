import { X } from "lucide-react";
import type { CSSProperties } from "react";
import { iconSizeOf } from "../../../config/conceptKinds.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { ConceptIcon } from "./ConceptIcon";
import "./ConceptToastPreview.css";

/**
 * A toast: its message, an optional action ("Undo") in the action color,
 * and a close button unless it is turned off. An alert is the same with its
 * icon slot before the message, and the close is its dismiss.
 */
export function ConceptToastPreview({
  element,
  style,
  text,
}: {
  element: ReviewConceptElement;
  style: CSSProperties;
  text: string;
}) {
  const action = element.toastAction?.trim();
  const alert = element.kind === "alert";
  return (
    <div
      aria-label={alert ? "Alert preview" : "Toast preview"}
      className="concept-toast"
      data-kind={element.kind}
      role="status"
      style={style}
    >
      {alert && element.iconName ? (
        <ConceptIcon
          color={element.iconColor}
          name={element.iconName}
          size={iconSizeOf(element)}
          svg={element.iconSvg}
        />
      ) : null}
      <span className="concept-toast__text">{text}</span>
      {action ? (
        <button
          className="concept-toast__action"
          style={{ color: element.accentColor }}
          type="button"
        >
          {action}
        </button>
      ) : null}
      {element.toastClose === false ? null : (
        <button
          aria-label={alert ? "Dismiss" : "Close"}
          className="concept-toast__close"
          type="button"
        >
          <X aria-hidden size="1em" />
        </button>
      )}
    </div>
  );
}
