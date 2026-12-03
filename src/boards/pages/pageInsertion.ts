import { toast } from "sonner";
import { createStatefulComponent } from "../../../config/componentStates.js";
import { createConceptElement } from "../../../config/conceptDefaults.js";
import { fromStyle } from "../../../config/conceptStyle.js";
import type { KitShader } from "../../../config/kitShaders.js";
import type { PageBox, PageDesign } from "../../../config/pageDesign.js";
import { cleanReviewCanvasComponent } from "../../../config/reviewCanvasComponent.js";
import type {
  ReviewConceptElement,
  ReviewConceptElementKind,
} from "../../../config/reviewConcept.js";
import type { BrandComponent } from "../components/model";
import type { LibraryPlacement } from "./pageLibraryDrag";

export function insertionBox(
  page: PageDesign,
  element: ReviewConceptElement,
  count: number,
  placement?: LibraryPlacement
): PageBox {
  const component = element.canvasComponent;
  let width = Math.min(360, page.width - 48);
  let height = element.kind === "navbar" ? 80 : 240;
  if (element.kind === "navbar" || element.kind === "table") {
    width = page.width - 48;
  }
  if (component) {
    const scale = Math.min(
      1,
      (page.width - 48) / component.width,
      (page.height - 48) / component.height
    );
    width = component.width * scale;
    height = component.height * scale;
  }
  const nextBox = {
    height: Math.min(height, page.height - 48),
    width,
    x: 24,
    y: Math.min(24 + count * 48, Math.max(0, page.height - height - 24)),
  };
  if (placement) {
    nextBox.x = Math.max(0, Math.min(placement.x, page.width - nextBox.width));
    nextBox.y = Math.max(
      0,
      Math.min(placement.y, page.height - nextBox.height)
    );
  }
  return nextBox;
}

const createPageElement = (
  value: string,
  kind: ReviewConceptElementKind,
  doc: Parameters<typeof createConceptElement>[1]
) =>
  value === "stateful-component"
    ? createStatefulComponent(doc)
    : createConceptElement(kind, doc);

export function insertedElement(
  value: string,
  doc: Parameters<typeof createConceptElement>[1] | null,
  canvasComponents: BrandComponent[],
  shader?: KitShader,
  extra?: Partial<ReviewConceptElement>
) {
  const style = doc?.componentStyles.find((s) => s.id === value);
  const component = canvasComponents.find(
    (item) => `canvas:${item.id}` === value
  );
  if (value.startsWith("canvas:") && !cleanReviewCanvasComponent(component)) {
    toast.error(
      "This component has missing or invalid artwork. Choose another component or repair its source."
    );
    return;
  }
  const kind = style ? style.kind : (value as ReviewConceptElementKind);
  let next = createPageElement(
    value,
    component ? "canvas" : kind,
    doc ?? undefined
  );
  if (component) {
    next = {
      ...next,
      canvasComponent: { ...component, pageFields: [] },
      text: component.name,
    };
  }
  if (shader) {
    next = { ...next, shader, text: shader.name };
  }
  if (style) {
    next = fromStyle(next, style);
  }
  if (extra) {
    next = { ...next, ...extra };
  }
  return next;
}
