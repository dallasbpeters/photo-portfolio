import type { CmsList } from "../../../../config/cmsBinding.js";
import type { CmsCollection } from "../../../../config/cmsModel.js";
import {
  CMS_PROP_LABELS,
  cmsPropsOf,
  cmsPropTarget,
} from "../../../../config/cmsProps.js";
import { layerText } from "../../../../config/conceptKinds.js";
import { everyElement } from "../../../../config/conceptSlots.js";
import type { ReviewConceptElement } from "../../../../config/reviewConcept.js";
import { kindLabel } from "../../../components/admin/ConceptControls";
import { PageSelect } from "../PageFields";
import type { usePageCanvas } from "../usePageCanvas";
import {
  bindableFields,
  itemLinkOptions,
  linkFields,
  propField,
  withLink,
  withProp,
} from "./cmsEdit";
import { useSiteCms } from "./SiteCms";
import { usePageLinkOptions } from "./SiteLinkSelect";

/** Kinds a click goes somewhere from: each can link to the item. */
const LINKABLE = new Set<ReviewConceptElement["kind"]>([
  "button",
  "link",
  "badge",
  "image",
  "card",
]);

/**
 * The CMS fields around a layer's own (CmsLayerFields.tsx): the components
 * inside a card, each with its own field and link, and the tabs that filter
 * a list.
 */

type Editor = ReturnType<typeof usePageCanvas>;

const NONE = "__none";

/** A layer's name in a picker: its kind and the start of its words. */
export const shortName = (layer: ReviewConceptElement) => {
  const words = layerText(layer).split("\n")[0]?.trim() ?? "";
  const cut = words.length > 18 ? `${words.slice(0, 18)}…` : words;
  return cut ? `${kindLabel(layer.kind)} “${cut}”` : kindLabel(layer.kind);
};

/**
 * The components inside a card or panel, each with its own fields: where a
 * field the card has no prop for goes, as a Category into a badge.
 */
export function InsideFields({
  editor,
  element,
  source,
}: {
  editor: Editor;
  element: ReviewConceptElement;
  source: CmsCollection;
}) {
  const own = editor.page.cms;
  const items = [
    ...usePageLinkOptions(),
    ...itemLinkOptions(useSiteCms()?.content),
  ];
  const inside = everyElement([element]).filter(
    (layer) =>
      layer.id !== element.id &&
      (cmsPropsOf(layer.kind).length > 0 || LINKABLE.has(layer.kind))
  );
  if (inside.length === 0) {
    return null;
  }
  return (
    <>
      <p className="page-builder__hint">Inside it</p>
      {inside.flatMap((layer) => {
        const props = cmsPropsOf(layer.kind);
        return props.map((prop) => (
          <PageSelect
            key={`${layer.id}:${prop}`}
            label={
              props.length > 1
                ? `${shortName(layer)} ${CMS_PROP_LABELS[prop].toLowerCase()}`
                : shortName(layer)
            }
            onChange={(field) =>
              editor.setCms(
                withProp(own, layer.id, prop, field === NONE ? null : field)
              )
            }
            options={[
              { label: "Designed", value: NONE },
              ...bindableFields(source, cmsPropTarget(prop)),
            ]}
            value={propField(own, layer.id, prop) ?? NONE}
          />
        ));
      })}
      {inside
        .filter((layer) => LINKABLE.has(layer.kind))
        .map((layer) => (
          <PageSelect
            key={`${layer.id}:link`}
            label={`${shortName(layer)} link`}
            onChange={(field) =>
              editor.setCms(
                withLink(own, layer.id, field === NONE ? null : field)
              )
            }
            options={[
              { label: "Designed link", value: NONE },
              ...linkFields(source),
              ...items,
            ]}
            value={own?.links?.[layer.id] ?? NONE}
          />
        ))}
    </>
  );
}

/**
 * Tabs that filter the list: which tabs component, and the field its tabs
 * are matched against (src/sites/cmsTabs.ts).
 */
export function TabsFilterFields({
  collection,
  list,
  save,
  tabs,
}: {
  collection: CmsCollection | undefined;
  list: CmsList;
  save: (list: CmsList | null) => void;
  tabs: { label: string; value: string }[];
}) {
  const { filterField: _f, filterTabs: _t, ...rest } = list;
  const fields = [
    { label: "Title", value: "title" },
    ...(collection?.fields ?? [])
      .filter((f) => ["text", "reference", "select", "toggle"].includes(f.type))
      .map((f) => ({ label: f.name, value: f.id })),
  ];
  return (
    <>
      <PageSelect
        label="Filter with tabs"
        onChange={(id) =>
          save(
            id === NONE
              ? rest
              : {
                  ...rest,
                  filterField: list.filterField ?? fields[1]?.value ?? "title",
                  filterTabs: id,
                }
          )
        }
        options={[{ label: "No tabs", value: NONE }, ...tabs]}
        value={list.filterTabs ?? NONE}
      />
      {list.filterTabs ? (
        <PageSelect
          label="Tabs match"
          onChange={(field) => save({ ...list, filterField: field })}
          options={fields}
          value={list.filterField ?? "title"}
        />
      ) : null}
      {list.filterTabs ? (
        <p className="page-builder__hint">
          A tab shows the items whose field reads as its name. A tab named All…
          shows them all.
        </p>
      ) : null}
    </>
  );
}
