import { toast } from "sonner";
import { stepsOf, withStep } from "../../../config/conceptSteps.js";
import type { FramerComponent } from "../../../config/framerComponent.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import type { PageContentSection } from "../../../config/pageSections.js";

/**
 * The page with a Framer Stage Menu layer turned into its Stage header
 * section (stageHeader.ts): every setting kept, the layer gone. A Stage
 * header the page already has takes the settings.
 */
export const asStageHeader = (
  page: PageDesign,
  layerId: string,
  framer: FramerComponent
): PageDesign | null => {
  const steps = stepsOf(page.concept);
  if (!steps.some((step) => step.elements.some((e) => e.id === layerId))) {
    return null;
  }
  const concept = steps.reduce(
    (next, step, index) =>
      withStep(next, index, {
        ...step,
        elements: step.elements.filter((e) => e.id !== layerId),
      }),
    page.concept
  );
  const { [layerId]: _gone, ...boxes } = page.boxes;
  const sections = page.sections ?? [];
  const existing = sections.find((s) => s.placement === "stage");
  const header: PageContentSection = existing
    ? { ...existing, stage: framer.props }
    : {
        anchor: "stage-header",
        body: "",
        eyebrow: "",
        heading: "",
        href: "",
        id: crypto.randomUUID(),
        linkLabel: "",
        placement: "stage",
        stage: framer.props,
      };
  return {
    ...page,
    boxes,
    concept,
    sections: existing
      ? sections.map((s) => (s.id === existing.id ? header : s))
      : [header, ...sections],
  };
};

export function StageHeaderConvert({
  framer,
  layerId,
  page,
  write,
}: {
  framer: FramerComponent;
  layerId: string;
  page: PageDesign;
  write: (page: PageDesign) => void;
}) {
  return (
    <button
      className="page-builder__button"
      onClick={() => {
        const next = asStageHeader(page, layerId, framer);
        if (!next) {
          toast.error("Move the menu out of its group first");
          return;
        }
        write(next);
        toast.success(
          "The menu is now the page's Stage header, in Page sections"
        );
      }}
      type="button"
    >
      Make this the page's Stage header
    </button>
  );
}
