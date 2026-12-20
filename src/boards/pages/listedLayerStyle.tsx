import { everyElement } from "../../../config/conceptSlots.js";
import { withOverrides } from "../../../config/conceptStyle.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import {
  findSectionElement,
  mapSectionElements,
  patchSectionElement,
} from "../../../config/sectionElements.js";
import { lookInStylePanel } from "../../components/admin/stackPanel";
import { PageStylePanel } from "./PageStylePanel";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

/**
 * The Style panel for a layer opened in a list, at any depth: a group in a
 * group, a card in a section, an image in a component. The same layout,
 * spacing, size, position, fill, corners, border and shadow a layer picked
 * on the canvas has, saved where the layer lives (the page or a section).
 */
export const listedLayerStyle = (editor: Editor) => {
  const sections = editor.page.sections ?? [];
  const slots = sections.flatMap((s) => [
    ...(s.slot ? [s.slot] : []),
    ...(s.story?.chapters ?? []).flatMap((c) => (c.slot ? [c.slot] : [])),
  ]);
  // Every layer, on the page and in its sections: a layer's grid is found
  // among them.
  const tops: ReviewConceptElement[] = [];
  for (const section of sections) {
    mapSectionElements(section, (el) => {
      tops.push(el);
      return el;
    });
  }
  const layers = [...editor.all, ...everyElement(tops)];
  return (listed: ReviewConceptElement) => {
    const inSection = Boolean(findSectionElement(sections, listed.id));
    return (
      <PageStylePanel
        brandDoc={editor.doc}
        element={listed}
        layers={layers}
        look={lookInStylePanel(listed)}
        onChange={(patch) =>
          inSection
            ? editor.write({
                ...editor.resolved,
                sections: patchSectionElement(sections, listed.id, (el) => ({
                  ...el,
                  ...withOverrides(el, patch),
                })),
              })
            : editor.patchElement(patch, false, listed.id)
        }
        slots={slots}
      />
    );
  };
};
