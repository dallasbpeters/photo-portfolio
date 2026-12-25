import {
  type BrandComponent,
  instanceOf,
  propValue,
} from "../../../boards/components/model";
import { containedBy } from "../../../config/graph";
import {
  isVisitorText,
  TEXT_FIELD,
  visitorLabelOf,
} from "../../../config/visitorText";
import type { BoardItem } from "../../../types";

/**
 * What a visitor may change on a board, grouped by frame: text layers
 * switched to "Visitors can edit", and the text and color settings the
 * component copies on it expose (overridable), as the server allows them
 * (api/_lib/boardVisitorEdit.ts).
 */

export interface VisitorField {
  /** The component's name, for telling two "Title"s apart. */
  component: string;
  itemId: string;
  label: string;
  propId: string;
  /** Words in a text editor, or a color in a picker. */
  type: "color" | "text";
  value: string;
}

export interface VisitorFieldGroup {
  fields: VisitorField[];
  id: string;
  name: string;
}

const fieldsOf = (
  instances: BoardItem[],
  components: BrandComponent[]
): VisitorField[] =>
  instances.flatMap((item) => {
    if (isVisitorText(item)) {
      return [
        {
          component: "Text",
          itemId: item.id,
          label: visitorLabelOf(item),
          propId: TEXT_FIELD,
          type: "text" as const,
          value: item.body ?? "",
        },
      ];
    }
    const instance = instanceOf(item);
    const component = components.find((c) => c.id === instance?.component);
    if (!(instance && component)) {
      return [];
    }
    return component.props
      .filter(
        (p) =>
          (p.type === "text" || p.type === "color") && p.overridable !== false
      )
      .map((p) => ({
        component: component.name,
        itemId: item.id,
        label: p.name,
        propId: p.id,
        type: p.type === "color" ? ("color" as const) : ("text" as const),
        value: propValue(component, p, instance.props),
      }));
  });

/** In reading order: top to bottom, then left to right. */
const reading = (a: BoardItem, b: BoardItem) => a.y - b.y || a.x - b.x;

export const visitorFields = (
  items: BoardItem[],
  components: BrandComponent[]
): VisitorFieldGroup[] => {
  const instances = items.filter(
    (i) => i.kind === "component" || isVisitorText(i)
  );
  const frames = items.filter((i) => i.kind === "frame").sort(reading);
  const placed = new Set<string>();
  const groups = frames.map((frame) => {
    const inside = containedBy(frame, instances)
      .filter((i) => !placed.has(i.id))
      .sort(reading);
    for (const i of inside) {
      placed.add(i.id);
    }
    return {
      fields: fieldsOf(inside, components),
      id: frame.id,
      name: frame.body?.trim() || "Frame",
    };
  });
  const loose = instances.filter((i) => !placed.has(i.id)).sort(reading);
  return [
    ...groups,
    { fields: fieldsOf(loose, components), id: "board", name: "On the board" },
  ].filter((g) => g.fields.length > 0);
};

/** The key a field's draft is kept under. */
export const fieldKey = (f: Pick<VisitorField, "itemId" | "propId">) =>
  `${f.itemId}:${f.propId}`;
