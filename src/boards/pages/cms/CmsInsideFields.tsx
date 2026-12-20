import type { CmsList } from "../../../../config/cmsBinding.js";
import type { CmsCollection } from "../../../../config/cmsModel.js";
import { layerText } from "../../../../config/conceptKinds.js";
import type { ReviewConceptElement } from "../../../../config/reviewConcept.js";
import { kindLabel } from "../../../components/admin/ConceptControls";
import { PageSelect } from "../PageFields";

/** The tabs that filter a CMS list, and a layer's name in a picker. */

const NONE = "__none";

/** A layer's name in a picker: its kind and the start of its words. */
export const shortName = (layer: ReviewConceptElement) => {
  const words = layerText(layer).split("\n")[0]?.trim() ?? "";
  const cut = words.length > 18 ? `${words.slice(0, 18)}…` : words;
  return cut ? `${kindLabel(layer.kind)} “${cut}”` : kindLabel(layer.kind);
};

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
