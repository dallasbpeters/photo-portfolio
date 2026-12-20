import { type ReactNode, useState } from "react";
import type { CmsList } from "../../../../config/cmsBinding.js";
import type { CmsCollection } from "../../../../config/cmsModel.js";
import { chapterCmsKey } from "../../../../config/cmsSections.js";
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
import { shortName, TabsFilterFields } from "./CmsInsideFields";
import { CmsPropSelects } from "./CmsPropSelects";
import {
  itemLinkOptions,
  linkFields,
  listAround,
  listOwnerAround,
  withLink,
  withList,
  withPageOf,
} from "./cmsEdit";
import { useSiteCms } from "./SiteCms";
import { usePageLinkOptions } from "./SiteLinkSelect";

type Editor = ReturnType<typeof usePageCanvas>;

const NONE = "__none";

/** A layer to wire to the CMS, wherever on the page it sits. */
interface CmsSpot {
  /** Writes the layer back: a setting set by hand in the CMS group. */
  change?: (next: ReviewConceptElement) => void;
  element: ReviewConceptElement;
  /**
   * The section's own list (its slot connected to the CMS): set there, with
   * Connect to CMS, so not set again here.
   */
  listSetAbove?: boolean;
  /** Puts it in a new collection list; null where that can't be done. */
  repeat: ((collectionId: string) => void) | null;
  /** The collection its section shows an item of, if any (cmsSections.ts). */
  sectionSource?: string;
  /** The top layers around it, to find the collection list it sits in. */
  tops: readonly ReviewConceptElement[];
}

/** Only what a change made differ, to patch the layer with. */
const changed = (
  was: ReviewConceptElement,
  next: ReviewConceptElement
): Partial<ReviewConceptElement> =>
  Object.fromEntries(
    Object.entries(next).filter(
      ([key, value]) => was[key as keyof ReviewConceptElement] !== value
    )
  );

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
        change: (next) => editor.patchElement(changed(element, next)),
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
  const holder = sections.find((s) => findSectionElement([s], elementId));
  // A component in a Story chapter reads the item its chapter shows; any
  // other, its section's (config/cmsBinding.ts fills them the same way).
  const chapter = holder?.story?.chapters.find((c) =>
    everyElement(c.slot?.elements ?? []).some((el) => el.id === elementId)
  );
  const bound = editor.page.cms?.sections;
  const sectionSource = holder
    ? ((chapter
        ? bound?.[chapterCmsKey(holder.id, chapter.id)]?.collectionId
        : undefined) ?? bound?.[holder.id]?.collectionId)
    : undefined;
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
        change: (next) =>
          editor.write({
            ...editor.resolved,
            sections: patchSectionElement(sections, elementId, () => next),
          }),
        element,
        listSetAbove:
          Boolean(editor.page.cms?.lists[elementId]) &&
          holder?.slot?.elements.length === 1 &&
          holder.slot.elements[0]?.id === elementId,
        repeat: isTop && element.kind !== "group" ? repeat : null,
        sectionSource,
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
  const pages = usePageLinkOptions();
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
  const tabs = everyElement([
    ...editor.all,
    ...sectionTops(page.sections ?? []),
  ])
    .filter((layer) => layer.kind === "tabs")
    .map((layer) => ({ label: shortName(layer), value: layer.id }));
  const inList = listAround(spot.tops, element.id, own?.lists ?? {});
  // The group it repeats in: its list's settings show here too, so how many,
  // from which item and in what order are found from the card itself.
  const owner = listOwnerAround(spot.tops, element.id, own?.lists ?? {});
  // A list reads its own collection, for everything inside it; a layer in
  // a list, that list's; else its section's (or chapter's), else the page's.
  const around =
    list?.collectionId ??
    inList?.collectionId ??
    spot.sectionSource ??
    own?.pageOf;
  const source = collections.find((c) => c.id === around);
  return (
    <PageSection open title="CMS">
      {lead}
      {owner && inList && owner !== element.id ? (
        // The list's own settings are the list's, set on the list: here,
        // only which it is (they showed twice, on the list and in it).
        <p className="page-builder__hint">
          Repeats once per item of{" "}
          {collections.find((c) => c.id === inList.collectionId)?.name ??
            "its collection"}
          . How many, which and in what order are set on the list.
        </p>
      ) : null}
      {element.kind === "group" && !spot.listSetAbove ? (
        <CollectionList
          collections={collections}
          list={list ?? null}
          // The item around it: its list's, its section's or the page's.
          outer={collections.find(
            (c) =>
              c.id ===
              (inList?.collectionId ?? spot.sectionSource ?? own?.pageOf)
          )}
          save={(next) => setCms(withList(own, element.id, next))}
          tabs={tabs}
        />
      ) : null}
      {source ? (
        <>
          <CmsPropSelects
            element={element}
            onElement={spot.change}
            own={own}
            setCms={setCms}
            source={source}
          />
          <PageSelect
            label="Links to"
            onChange={(field) =>
              setCms(withLink(own, element.id, field === NONE ? null : field))
            }
            options={[
              { label: "Designed link", value: NONE },
              ...linkFields(source),
              ...pages,
              ...itemLinkOptions(cms.content),
            ]}
            value={own?.links?.[element.id] ?? NONE}
          />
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
  outer,
  save,
  tabs = [],
}: {
  collections: readonly CmsCollection[];
  list: CmsList | null;
  /** The collection of the item around the list, when there is one. */
  outer?: CmsCollection;
  save: (list: CmsList | null) => void;
  /** The page's tabs components, to filter the list with. */
  tabs?: { label: string; value: string }[];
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
  // The item around it naming items of this list's collection: a project's
  // services, in a list of services inside a list of projects.
  // Every field of the item around it that names other items: picking one
  // lists the items it names, from the collection it points into.
  const naming = (outer?.fields ?? []).filter(
    (f) => f.type === "references" || f.type === "reference"
  );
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
          {naming.length || list.from ? (
            <PageSelect
              label="Show items"
              onChange={(field) => {
                const { from: _old, ...rest } = list;
                const target = naming.find((f) => f.id === field)?.collectionId;
                save(
                  field === NONE
                    ? rest
                    : {
                        ...rest,
                        // The list shows the collection the field points into.
                        ...(target ? { collectionId: target } : {}),
                        from: field,
                      }
                );
              }}
              options={[
                {
                  label: `All of ${collection?.name ?? "the collection"}`,
                  value: NONE,
                },
                ...naming.map((f) => ({
                  label: `The ${outer?.name ?? "item"}'s ${f.name}`,
                  value: f.id,
                })),
              ]}
              value={list.from ?? NONE}
            />
          ) : null}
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
          {tabs.length ? (
            <TabsFilterFields
              collection={collection}
              list={list}
              save={save}
              tabs={tabs}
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
