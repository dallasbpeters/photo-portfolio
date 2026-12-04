import { createContext, useContext, useState } from "react";
import { withCanvasValue } from "../../../config/canvasFields.js";
import { stateLabel } from "../../../config/componentStates.js";
import { MAX_TRIGGERS } from "../../../config/componentTriggers.js";
import { MAX_SLOT_ELEMENTS } from "../../../config/conceptSlots.js";
import { freshIds } from "../../../config/conceptSteps.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Input } from "../../components/ui/input";
import { ColorWell } from "../ColorWell";
import { FIELDS_OF, fieldValue } from "../components/fields";
import {
  dimensionOf,
  layerDimensions,
  withDimension,
} from "../components/layerDimensions";
import type { BrandComponent } from "../components/model";
import { CanvasTextLayout } from "./CanvasTextLayout";
import { PageField, PageNumber, PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import type { usePageCanvas } from "./usePageCanvas";
import { VariantTiming } from "./VariantTiming";

export const CanvasLayerPick = createContext<{
  picked: { variant: string; lid: string } | null;
  pick: (variant: string, lid: string) => void;
} | null>(null);

export function CanvasVariantLayerFields({
  editor,
  owner,
  index,
  component,
}: {
  editor: ReturnType<typeof usePageCanvas>;
  owner: ReviewConceptElement;
  index: number;
  component: BrandComponent;
}) {
  const selection = useContext(CanvasLayerPick);
  const [local, setLocal] = useState("");
  const variant = owner.group?.elements[index];
  if (!(variant && owner.group)) {
    return null;
  }
  const target = editor.element;
  if (!target) {
    return null;
  }
  const elementId = target.id === variant.id ? undefined : target.id;
  const choice =
    selection?.picked?.variant === target.id ? selection.picked.lid : local;
  const layer =
    component.layers.find((l) => l.lid === choice) ?? component.layers[0];
  if (!layer) {
    return null;
  }
  const save = (canvasComponent: BrandComponent) =>
    editor.patchElement({ canvasComponent }, false, target.id);
  const rules = owner.group.triggers ?? [];
  const rule = rules.find(
    (r) =>
      r.elementId === elementId &&
      r.from === index &&
      r.source === layer.lid &&
      r.on === "click"
  );
  const options = component.layers.map((l, i) => ({
    label: l.body?.trim().slice(0, 60) || `${l.kind} ${i + 1}`,
    value: l.lid,
  }));
  return (
    <PageSection title="Variant layer">
      <PageSelect
        label="Layer in variant"
        onChange={(lid) => {
          setLocal(lid);
          selection?.pick(target.id, lid);
        }}
        options={options}
        value={layer.lid}
      />
      <PageSelect
        label="Layer click switches to"
        onChange={(value) => {
          const { group } = owner;
          if (!group) {
            return;
          }
          const next = rules.filter((r) => r !== rule);
          if (value === "new") {
            const destination = {
              ...freshIds(variant),
              stateName: `Variant ${group.elements.length + 1}`,
            };
            next.push({
              from: index,
              on: "click",
              source: layer.lid,
              to: group.elements.length,
              ...(elementId ? { elementId } : {}),
            });
            editor.patchElement(
              {
                group: {
                  ...group,
                  elements: [...group.elements, destination],
                  triggers: next,
                },
              },
              false,
              owner.id
            );
            editor.setSelected(destination.id);
            return;
          }
          if (value !== "none" && next.length < MAX_TRIGGERS) {
            next.push({
              ...rule,
              ...(elementId ? { elementId } : {}),
              from: index,
              on: "click",
              source: layer.lid,
              to: Number(value),
            });
          }
          editor.patchElement(
            { group: { ...group, triggers: next } },
            false,
            owner.id
          );
        }}
        options={[
          { label: "No action", value: "none" },
          ...(owner.group.elements.length < MAX_SLOT_ELEMENTS &&
          (rule || rules.length < MAX_TRIGGERS)
            ? [{ label: "Create variant and switch to it", value: "new" }]
            : []),
          ...owner.group.elements.flatMap((v, i) =>
            i === index ? [] : [{ label: stateLabel(v, i), value: String(i) }]
          ),
        ]}
        value={rule ? String(rule.to) : "none"}
      />
      {rule && (
        <VariantTiming
          layer
          onChange={(next) =>
            editor.patchElement(
              {
                group: {
                  ...owner.group,
                  elements: owner.group?.elements ?? [],
                  triggers: rules.map((r) => (r === rule ? next : r)),
                },
              },
              false,
              owner.id
            )
          }
          trigger={rule}
        />
      )}
      <CanvasTextLayout component={component} lid={layer.lid} save={save} />
      {layerDimensions.map((key) => {
        const opacity = key === "opacity";
        const size = key === "width" || key === "height";
        let minimum = -100_000;
        if (size) {
          minimum = 1;
        }
        if (opacity) {
          minimum = 0;
        }
        return (
          <PageNumber
            key={key}
            label={opacity ? "Layer opacity (%)" : `Layer ${key}`}
            max={opacity ? 100 : 100_000}
            min={minimum}
            onChange={(value) =>
              save({
                ...component,
                layers: component.layers.map((l) =>
                  l.lid === layer.lid
                    ? withDimension(l, key, opacity ? value / 100 : value)
                    : l
                ),
                pageFields: [
                  ...new Set([
                    ...(component.pageFields ?? []),
                    `${layer.lid}:${key}`,
                  ]),
                ],
              })
            }
            value={dimensionOf(layer, key) * (opacity ? 100 : 1)}
          />
        );
      })}
      {(FIELDS_OF[layer.kind] ?? []).map((field) => {
        const label = `Layer ${field.label.toLowerCase()}`;
        const value = fieldValue(layer, field.field) ?? "";
        const set = (next: string) =>
          save(
            withCanvasValue(
              component,
              [{ field: field.field, lid: layer.lid }],
              next
            )
          );
        return (
          <PageField key={field.field} label={label}>
            {field.type === "color" ? (
              <ColorWell
                bindPalette
                label={label}
                onChange={set}
                value={value || "#000000"}
              />
            ) : (
              <Input
                aria-label={label}
                onChange={(e) => set(e.target.value)}
                size="sm"
                tone="board"
                value={value}
              />
            )}
          </PageField>
        );
      })}
    </PageSection>
  );
}
