import type { ReactNode } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import type { ConceptStyle } from "../../../config/conceptStyle.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";

/** ReviewConceptElementFields' props: one element's fields, and its actions. */
export interface ElementFieldsProps {
  /** Actions the list offers on this element (group, ungroup). */
  actions?: ReactNode;
  brandDoc?: BrandKitDoc | null;
  /** How many slots deep the element sits; past the limit it has none. */
  depth?: number;
  element: ReviewConceptElement;
  /** In a slot: starts folded to its name, whatever its depth. */
  folded?: boolean;
  /** When the parent is a grid, allow explicit cell placement. */
  gridColumns?: number;
  /** The control that moves the element within its list. */
  handle?: ReactNode;
  /** Open this control by default even when it sits in a slot. */
  initiallyOpen?: boolean;
  /** One of a slot's listed components (ConceptElementList), not a panel's own. */
  listed?: boolean;
  /** The kit style editor: only the look (type, box, color), not content. */
  lookOnly?: boolean;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
  onDuplicate?: () => void;
  /** Follow a kit style, or (null) stop following one. */
  onLink?: (style: ConceptStyle | null) => void;
  onRemove?: () => void;
  /** All controls for a component nested in a kit component's slots. */
  showAllProps?: boolean;
  /** The kit styles this element could follow: those of its kind. */
  styles?: ConceptStyle[];
}
