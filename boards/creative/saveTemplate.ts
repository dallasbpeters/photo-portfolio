import type { BoardItem } from "../../types";
import { draftFrom, expandInstance, instanceOf } from "../components/model";
import { componentById } from "../components/store";
import { templatesChanged } from "../studio/useStudioTemplates";
import { componentsApi } from "./components/componentsApi";

/**
 * A frame saved to the Studio as a template (studio/layouts/templates.ts):
 * its layers, where they sit on it, kept with the brand as a component
 * marked as a template. Component copies on it are saved as their layers.
 * Saved again, the same template is updated: the frame keeps its id.
 */

export const TEMPLATE_KEY = "studioTemplate";

export const templateIdOf = (frame: BoardItem): string | null => {
  const id = (frame.config as Record<string, unknown> | null)?.[TEMPLATE_KEY];
  return typeof id === "string" ? id : null;
};

const flattened = (layers: BoardItem[]): BoardItem[] =>
  layers.flatMap((layer) => {
    const instance = instanceOf(layer);
    const component = instance ? componentById(instance.component) : null;
    return component ? expandInstance(layer, component) : [layer];
  });

export const saveFrameAsTemplate = async (
  frame: BoardItem,
  layers: BoardItem[],
  kitId: string
): Promise<string> => {
  const flat = flattened(layers);
  if (flat.length === 0) {
    throw new Error("Put something in the frame first");
  }
  const name = frame.body?.trim() || "Template";
  const draft = draftFrom(flat, frame, name, [], () => null, frame);
  const id = templateIdOf(frame);
  const saved = await componentsApi.save({
    ...draft,
    placement: { ...draft.placement, template: 1 },
    ...(id ? { id } : { kitId }),
  });
  templatesChanged();
  return saved.id;
};
