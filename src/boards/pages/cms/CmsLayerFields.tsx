import { type ReactNode, useState } from "react";
import type { CmsList } from "../../../../config/cmsBinding.js";
import type { CmsCollection } from "../../../../config/cmsModel.js";
import {
  CMS_PROP_LABELS,
  cmsPropsOf,
  cmsPropTarget,
} from "../../../../config/cmsProps.js";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { layerText } from "../../../../config/conceptKinds.js";
import { everyElement } from "../../../../config/conceptSlots.js";
import type { PageContentSection } from "../../../../config/pageSections.js";
import type { ReviewConceptElement } from "../../../../config/reviewConcept.js";
import {
  findSectionElement,
  mapSectionElements,
  patchSectionElement,
} from "../../../../config/sectionElements.js";
import { kindLabel } from "../../../components/admin/ConceptControls";
import { PageNumber, PageSelect } from "../PageFields";
import { PageSection } from "../PageSection";
import type { usePageCanvas } from "../usePageCanvas";
import {
  bindableFields,
  linkFields,
  listAround,
  listOwnerAround,
  propField,
  withLink,
  withList,
  withPageOf,
  withProp,
} from "./cmsEdit";
import { useSiteCms } from "./SiteCms";

type Editor = ReturnType<typeof usePageCanvas>;

const NONE = "__none";

/** A layer to wire to the CMS, wherever on the page it sits. */
interface CmsSpot {
  element: ReviewConceptElement;
  /** Puts it in a new collection list; null where that can't be done. */
  repeat: ((collectionId: string) => void) | null;
  /** The top layers around it, to find the collection list it sits in. */
  tops: readonly ReviewConceptElement[];
}

/** The selected canvas layer's place in the CMS (CmsFields). */
export function CmsLayerFields({ editor }: { editor: Editor }) {
  const { element } = editor;
  if (!element) {
    return null;
  }
  const isRoot = editor.elements.some((el) => el.id === element.id);
  return (
    <CmsFields
      editor={editor}
      spot={{
        element,
        repeat:
          isRoot && element.kind !== "group" ? editor.repeatSelected : null,
        tops: editor.all,
      }}
    />
  );
}

/** Every top layer in the page's sections: slots, chapters, the Stage. */
const sectionTops = (sections: PageContentSection[]) => {
  const tops: ReviewConceptElement[] = [];
  for (const section of sections) {
    mapSectionElements(section, (el) => {
      tops.push(el);
      return el;
    });
  }
  return tops;
};

/**
 * A component in a section's slot or a Story chapter, in the CMS: the same
 * fields a canvas layer has. One straight in a slot can repeat per item.
 */
export function CmsSectionFields({
  editor,
  elementId,
  lead,
}: {
  editor: Editor;
  elementId: string;
  /** Shown first in the CMS group: SectionCmsFields' component picker. */
  lead?: ReactNode;
}) {
  const sections = editor.page.sections ?? [];
  const element = findSectionElement(sections, elementId);
  if (!element) {
    return null;
  }
  const tops = sectionTops(sections);
  const isTop = tops.some((el) => el.id === elementId);
  const repeat = (collectionId: string) => {
    const group = createConceptElement("group", editor.doc);
    const wrapped: ReviewConceptElement = {
      ...group,
      group: { ...(group.group ?? { elements: [] }), elements: [element] },
    };
    const cms = withList(editor.resolved.cms, group.id, {
      collectionId,
      limit: 10,
    });
    editor.write({
      ...editor.resolved,
      ...(cms ? { cms } : {}),
      sections: patchSectionElement(sections, elementId, () => wrapped),
    });
  };
  return (
    <CmsFields
      editor={editor}
      lead={lead}
      spot={{
        element,
        repeat: isTop && element.kind !== "group" ? repeat : null,
        tops,
      }}
    />
  );
}

/**
 * The CMS in a section's own fields (the right panel): pick one of its
 * components, then wire it as the floating panel does (CmsSectionFields).
 */
export function SectionCmsFields({
  editor,
  section,
}: {
  editor: Editor;
  section: PageContentSection;
}) {
  const elements = everyElement(sectionTops([section]));
  const [picked, pick] = useState("");
  const chosen = elements.find((el) => el.id === picked) ?? elements[0];
  if (!chosen) {
    return null;
  }
  return (
    <CmsSectionFields
      editor={editor}
      elementId={chosen.id}
      key={chosen.id}
      lead={
        <PageSelect
          label="CMS for"
          onChange={pick}
          options={elements.map((el, i) => ({
            label: `${kindLabel(el.kind)}: ${layerText(el) || i + 1}`,
            value: el.id,
          }))}
          value={chosen.id}
        />
      }
    />
  );
}

/**
 * A layer's place in the CMS, Framer style: a group can be a collection
 * list, and a layer inside one (or on a collection page) takes a field for
 * each of its properties and can link to the item.
 */
function CmsFields({
  editor,
  lead,
  spot,
}: {
  editor: Editor;
  lead?: ReactNode;
  spot: CmsSpot;
}) {
  const cms = useSiteCms();
  const { page, setCms } = editor;
  const { element } = spot;
  const collections = cms?.content?.collections ?? [];
  if (!cms) {
    return null;
  }
  if (!collections.length) {
    return (
      <PageSection open title="CMS">
        {lead}
        <p className="page-builder__hint">
          {cms.content
            ? "This site has no collections yet. Make one in the CMS tab on the left. Then pick a field here for each of this layer's properties."
            : "Loading the site's collections…"}
        </p>
      </PageSection>
    );
  }
  const own = page.cms;
  const list = own?.lists[element.id];
  const inList = listAround(spot.tops, element.id, own?.lists ?? {});
  // The group it repeats in: its list's settings show here too, so how many,
  // from which item and in what order are found from the card itself.
  const owner = listOwnerAround(spot.tops, element.id, own?.lists ?? {});
  const around = inList?.collectionId ?? own?.pageOf;
  const source = collections.find((c) => c.id === around);
  return (
    <PageSection open title="CMS">
      {lead}
      {owner && inList && owner !== element.id ? (
        <>
          <p className="page-builder__hint">
            It repeats once per item in this list:
          </p>
          <CollectionList
            collections={collections}
            list={inList}
            save={(next) => setCms(withList(own, owner, next))}
          />
        </>
      ) : null}
      {element.kind === "group" ? (
        <CollectionList
          collections={collections}
          list={list ?? null}
          save={(next) => setCms(withList(own, element.id, next))}
        />
      ) : null}
      {source ? (
        <>
          {cmsPropsOf(element.kind).map((prop) => (
            <PageSelect
              key={prop}
              label={`${CMS_PROP_LABELS[prop]} from`}
              onChange={(field) =>
                setCms(
                  withProp(own, element.id, prop, field === NONE ? null : field)
                )
              }
              options={[
                { label: "Designed", value: NONE },
                ...bindableFields(source, cmsPropTarget(prop)),
              ]}
              value={propField(own, element.id, prop) ?? NONE}
            />
          ))}
          <PageSelect
            label="Links to"
            onChange={(field) =>
              setCms(withLink(own, element.id, field === NONE ? null : field))
            }
            options={[
              { label: "Designed link", value: NONE },
              ...linkFields(source),
            ]}
            value={own?.links?.[element.id] ?? NONE}
          />
          <InsideFields editor={editor} element={element} source={source} />
          {/* On a collection page, a component can still list items. */}
          {inList ? null : (
            <RepeatOrHint
              collections={collections}
              hint={false}
              repeat={spot.repeat}
            />
          )}
        </>
      ) : (
        <RepeatOrHint collections={collections} repeat={spot.repeat} />
      )}
    </PageSection>
  );
}

/** A layer's name in a picker: its kind and the start of its words. */
const shortName = (layer: ReviewConceptElement) => {
  const words = layerText(layer).split("\n")[0]?.trim() ?? "";
  const cut = words.length > 18 ? `${words.slice(0, 18)}…` : words;
  return cut ? `${kindLabel(layer.kind)} “${cut}”` : kindLabel(layer.kind);
};

/**
 * The components inside a card or panel, each with its own fields: where a
 * field the card has no prop for goes, as a Category into a badge.
 */
function InsideFields({
  editor,
  element,
  source,
}: {
  editor: Editor;
  element: ReviewConceptElement;
  source: CmsCollection;
}) {
  const own = editor.page.cms;
  const inside = everyElement([element]).filter(
    (layer) => layer.id !== element.id && cmsPropsOf(layer.kind).length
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
    </>
  );
}

/**
 * A layer with no item to read: repeat it for each item of a collection
 * (it is wrapped in a collection list), or say how else it gets one.
 */
function RepeatOrHint({
  collections,
  hint = true,
  repeat,
}: {
  collections: readonly CmsCollection[];
  /** False: the select alone, where the fields above already explain. */
  hint?: boolean;
  repeat: CmsSpot["repeat"];
}) {
  return (
    <>
      {repeat ? (
        <PageSelect
          label="Repeat for each item in"
          onChange={(id) => {
            if (id !== NONE) {
              repeat(id);
            }
          }}
          options={[
            { label: "Not repeated", value: NONE },
            ...collections.map((c) => ({ label: c.name, value: c.id })),
          ]}
          value={NONE}
        />
      ) : null}
      {hint ? (
        <p className="page-builder__hint">
          {repeat
            ? "Repeat it for a collection's items, or make the page a collection page, then pick a field for each of its properties."
            : "To show content here, put this layer in a collection list or make the page a collection page."}
        </p>
      ) : null}
    </>
  );
}

function CollectionList({
  collections,
  list,
  save,
}: {
  collections: readonly CmsCollection[];
  list: CmsList | null;
  save: (list: CmsList | null) => void;
}) {
  const collection = collections.find((c) => c.id === list?.collectionId);
  const sortable = [
    { label: "Item order", value: NONE },
    { label: "Title", value: "title" },
    ...(collection?.fields ?? [])
      .filter((f) => ["text", "date", "number"].includes(f.type))
      .map((f) => ({ label: f.name, value: f.id })),
  ];
  const toggles = (collection?.fields ?? []).filter((f) => f.type === "toggle");
  return (
    <>
      <PageSelect
        label="Collection list"
        onChange={(value) =>
          save(
            value === NONE
              ? null
              : { collectionId: value, limit: list?.limit ?? 10 }
          )
        }
        options={[
          { label: "Not a list", value: NONE },
          ...collections.map((c) => ({ label: c.name, value: c.id })),
        ]}
        value={list?.collectionId ?? NONE}
      />
      {list ? (
        <>
          <p className="page-builder__hint">
            This group's layers repeat once per published item.
          </p>
          <div className="page-builder__numbers">
            <PageNumber
              label="Show at most"
              max={100}
              min={1}
              onChange={(limit) => save({ ...list, limit })}
              value={list.limit}
            />
            <PageNumber
              label="Skip first"
              max={100}
              min={0}
              onChange={(offset) => {
                const { offset: _old, ...rest } = list;
                save(offset > 0 ? { ...rest, offset } : rest);
              }}
              value={list.offset ?? 0}
            />
          </div>
          <div className="page-builder__numbers">
            <PageSelect
              label="Sort by"
              onChange={(field) => {
                const { sort: _old, ...rest } = list;
                save(
                  field === NONE
                    ? rest
                    : {
                        ...rest,
                        sort: {
                          direction: list.sort?.direction ?? "asc",
                          field,
                        },
                      }
                );
              }}
              options={sortable}
              value={list.sort?.field ?? NONE}
            />
            {list.sort ? (
              <PageSelect
                label="Order"
                onChange={(direction) =>
                  list.sort &&
                  save({
                    ...list,
                    sort: {
                      ...list.sort,
                      direction: direction === "desc" ? "desc" : "asc",
                    },
                  })
                }
                options={[
                  { label: "Ascending", value: "asc" },
                  { label: "Descending", value: "desc" },
                ]}
                value={list.sort.direction}
              />
            ) : null}
          </div>
          {toggles.length ? (
            <PageSelect
              label="Only items where"
              onChange={(field) => {
                const { onlyWhere: _old, ...rest } = list;
                save(field === NONE ? rest : { ...rest, onlyWhere: field });
              }}
              options={[
                { label: "Any item", value: NONE },
                ...toggles.map((f) => ({
                  label: `${f.name} is on`,
                  value: f.id,
                })),
              ]}
              value={list.onlyWhere ?? NONE}
            />
          ) : null}
        </>
      ) : null}
    </>
  );
}

/** Page settings: draw this page once per item of a collection. */
export function CmsPageOf({ editor }: { editor: Editor }) {
  const cms = useSiteCms();
  const collections = cms?.content?.collections ?? [];
  const { page, setCms } = editor;
  if (!(collections.length && page.route)) {
    return null;
  }
  return (
    <PageSelect
      label="Collection page for"
      onChange={(id) => setCms(withPageOf(page.cms, id === NONE ? null : id))}
      options={[
        { label: "Not a collection page", value: NONE },
        ...collections.map((c) => ({ label: c.name, value: c.id })),
      ]}
      value={page.cms?.pageOf ?? NONE}
    />
  );
}
