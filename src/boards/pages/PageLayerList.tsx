import { Collapsible } from "@base-ui/react/collapsible";
import { ChevronRight, EyeOff, Ungroup } from "lucide-react";
import { useState } from "react";
import { MAX_SLOT_DEPTH } from "../../../config/conceptSlots.js";
import { layerSlots } from "../../../config/pageLayerMove.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { SortableList } from "../../components/admin/SortableList";
import { hoverLayer } from "./layerHover";
import { layerIcon, layerLabel } from "./layerIcons";
import { useLayerDrag } from "./PageLayerDrag";
import { PageLayerRename } from "./PageLayerRename";

interface LayerListProps {
  depth?: number;
  elements: ReviewConceptElement[];
  /** Root layers left out at the breakpoint being edited, and its name. */
  hidden?: { ids: string[]; on: string };
  initiallyHidden?: ReadonlySet<string>;
  onChange: (elements: ReviewConceptElement[]) => void;
  onSelect: (id: string) => void;
  onToggle?: (id: string) => void;
  onUngroup?: (id: string) => void;
  selected: string | null;
  /** Every selected root layer; shift-click adds or removes one. */
  selection?: string[];
}

function layerVisibility(
  id: string,
  hidden: LayerListProps["hidden"],
  initiallyHidden?: ReadonlySet<string>
) {
  if (hidden?.ids.includes(id)) {
    return `Hidden on ${hidden.on}`;
  }
  return initiallyHidden?.has(id) ? "Initially hidden" : undefined;
}

export function PageLayerList({
  elements,
  depth = 0,
  hidden,
  initiallyHidden,
  selected,
  selection = [],
  onSelect,
  onChange,
  onToggle,
  onUngroup,
}: LayerListProps) {
  const drag = useLayerDrag();
  // The layer whose name is being typed, Framer's double-click to rename.
  const [renaming, setRenaming] = useState<string | null>(null);
  const update = (item: ReviewConceptElement) =>
    onChange(elements.map((el) => (el.id === item.id ? item : el)));
  return (
    <SortableList
      itemLabel={(el) => `${el.kind} layer ${layerLabel(el)}`}
      items={elements}
      nativeDrag={drag.enabled}
      onReorder={(ids) => {
        const byId = new Map(elements.map((el) => [el.id, el]));
        const next = ids.map((id) => byId.get(id));
        if (
          next.length === elements.length &&
          next.every((el) => el !== undefined)
        ) {
          onChange(next);
        }
      }}
    >
      {(el, { compact, handle }) => {
        const label = layerLabel(el);
        const slots = layerSlots(el.kind).flatMap((name) => {
          const slot = el.slots?.[name];
          return slot?.elements.length ||
            (drag.enabled && depth < MAX_SLOT_DEPTH)
            ? [{ name, slot: slot ?? { elements: [] } }]
            : [];
        });
        const hasChildren = Boolean(el.group?.elements.length || slots.length);
        const visibility = layerVisibility(el.id, hidden, initiallyHidden);
        const Icon = layerIcon(el);
        const row = (
          <div
            className="page-builder__layer-row"
            {...drag.props(el.id, el.kind === "group")}
            draggable={false}
          >
            {(drag.enabled || elements.length > 1) && handle}
            {hasChildren && (
              <Collapsible.Trigger
                aria-label={`Children of ${el.kind} layer ${label}`}
                className="page-builder__layer-disclosure"
              >
                <ChevronRight aria-hidden size={14} />
              </Collapsible.Trigger>
            )}
            {renaming === el.id ? (
              <PageLayerRename
                name={label}
                onDone={(name) => {
                  setRenaming(null);
                  const next = name?.trim();
                  if (name === null || next === label) {
                    return;
                  }
                  const { layerName: _, ...rest } = el;
                  if (el.stateName) {
                    update({ ...el, stateName: next || el.stateName });
                  } else {
                    update(next ? { ...rest, layerName: next } : rest);
                  }
                }}
              />
            ) : (
              <button
                aria-pressed={selected === el.id || selection.includes(el.id)}
                className="page-builder__layer"
                data-hidden={visibility && true}
                data-layer-id={el.id}
                draggable={drag.enabled}
                onClick={(event) =>
                  event.shiftKey && onToggle && depth === 0
                    ? onToggle(el.id)
                    : onSelect(el.id)
                }
                onDoubleClick={() => setRenaming(el.id)}
                onPointerEnter={(event) =>
                  hoverLayer(event.currentTarget, el.id)
                }
                onPointerLeave={(event) =>
                  hoverLayer(event.currentTarget, null)
                }
                title={`${el.kind}: double-click to rename`}
                type="button"
              >
                <Icon
                  aria-hidden
                  className="page-builder__layer-icon"
                  size={14}
                />
                <span className="page-builder__layer-kind">{el.kind} </span>
                <span className="page-builder__layer-name">{label}</span>
                {visibility ? (
                  <EyeOff
                    aria-label={visibility}
                    className="page-builder__layer-hidden"
                    role="img"
                    size={12}
                  />
                ) : null}
              </button>
            )}
            {el.kind === "group" && onUngroup ? (
              <button
                aria-label={`Ungroup ${label}`}
                className="page-builder__layer-ungroup"
                onClick={() => onUngroup(el.id)}
                title={`Ungroup ${label}`}
                type="button"
              >
                <Ungroup aria-hidden size={14} />
              </button>
            ) : null}
          </div>
        );
        if (!hasChildren) {
          return row;
        }
        return (
          <Collapsible.Root
            defaultOpen={Boolean(
              el.group?.elements.length ||
                slots.some(({ slot }) => slot.elements.length > 0)
            )}
          >
            {row}
            <Collapsible.Panel keepMounted>
              <div hidden={compact}>
                {slots.map(({ name, slot }) => (
                  <Collapsible.Root
                    className="page-builder__layer-children"
                    defaultOpen
                    key={name}
                  >
                    <Collapsible.Trigger
                      {...drag.target(el.id, name)}
                      aria-label={`${name} slot of ${label}`}
                      className="page-builder__layer-disclosure page-builder__slot-label"
                    >
                      <ChevronRight aria-hidden size={14} />
                      {name}
                    </Collapsible.Trigger>
                    <Collapsible.Panel
                      className="page-builder__layer-children"
                      keepMounted
                    >
                      <PageLayerList
                        depth={depth + 1}
                        elements={slot.elements}
                        initiallyHidden={initiallyHidden}
                        onChange={(next) =>
                          update({
                            ...el,
                            slots: {
                              ...el.slots,
                              [name]: { ...slot, elements: next },
                            },
                          })
                        }
                        onSelect={onSelect}
                        onUngroup={onUngroup}
                        selected={selected}
                      />
                    </Collapsible.Panel>
                  </Collapsible.Root>
                ))}
                {el.group?.elements.length ? (
                  <div className="page-builder__layer-children">
                    <PageLayerList
                      depth={depth + 1}
                      elements={el.group.elements}
                      initiallyHidden={initiallyHidden}
                      onChange={(next) =>
                        update({
                          ...el,
                          group: { ...el.group, elements: next },
                        })
                      }
                      onSelect={onSelect}
                      onUngroup={onUngroup}
                      selected={selected}
                    />
                  </div>
                ) : null}
              </div>
            </Collapsible.Panel>
          </Collapsible.Root>
        );
      }}
    </SortableList>
  );
}
