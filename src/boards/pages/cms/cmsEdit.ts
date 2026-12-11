import {
  type CmsBinding,
  type CmsBindTarget,
  type CmsContent,
  type CmsList,
  ITEM_LINK,
  type PageCms,
} from "../../../../config/cmsBinding.js";
import {
  CARD_SETTING_FIELD_TYPES,
  type CardSettingField,
} from "../../../../config/cmsCardSettings.js";
import {
  type CmsCollection,
  type CmsFieldType,
  linkTextKey,
  linkTitleKey,
} from "../../../../config/cmsModel.js";
import { type CmsProp, cmsPropTarget } from "../../../../config/cmsProps.js";
import type { ReviewConceptElement } from "../../../../config/reviewConcept.js";

/**
 * Edits to a page's CMS settings, each returning the settings to store (or
 * undefined once nothing is left), so the editor writes them in one step.
 */

const EMPTY: PageCms = { bindings: {}, lists: {} };

const settled = (cms: PageCms): PageCms | undefined =>
  Object.keys(cms.bindings).length ||
  Object.keys(cms.props ?? {}).length ||
  Object.keys(cms.lists).length ||
  Object.keys(cms.links ?? {}).length ||
  cms.pageOf
    ? cms
    : undefined;

export const withBinding = (
  cms: PageCms | undefined,
  id: string,
  binding: CmsBinding | null
): PageCms | undefined => {
  const { [id]: _old, ...bindings } = (cms ?? EMPTY).bindings;
  return settled({
    ...EMPTY,
    ...cms,
    bindings: binding ? { ...bindings, [id]: binding } : bindings,
  });
};

/**
 * One prop of a layer read from a field, or no longer (null). Replaces the
 * layer's older single binding for the same thing (its words or picture).
 */
export const withProp = (
  cms: PageCms | undefined,
  id: string,
  prop: CmsProp,
  field: string | null
): PageCms | undefined => {
  const base = { ...EMPTY, ...cms };
  const { [id]: legacy, ...bindings } = base.bindings;
  const keepLegacy =
    legacy &&
    !(legacy.to === cmsPropTarget(prop) && ["text", "image"].includes(prop));
  const { [id]: own = {}, ...others } = base.props ?? {};
  const { [prop]: _old, ...rest } = own;
  const mine = field ? { ...rest, [prop]: field } : rest;
  const props = Object.keys(mine).length ? { ...others, [id]: mine } : others;
  const { props: _gone, ...without } = base;
  return settled({
    ...without,
    bindings: keepLegacy && legacy ? { ...bindings, [id]: legacy } : bindings,
    ...(Object.keys(props).length ? { props } : {}),
  });
};

/** The field a layer's prop reads, counting its older single binding. */
export const propField = (
  cms: PageCms | undefined,
  id: string,
  prop: CmsProp
): string | null => {
  const own = cms?.props?.[id]?.[prop];
  if (own) {
    return own;
  }
  const legacy = cms?.bindings[id];
  return legacy && (prop === "text" || prop === "image") && legacy.to === prop
    ? legacy.field
    : null;
};

export const withLink = (
  cms: PageCms | undefined,
  id: string,
  field: string | null
): PageCms | undefined => {
  const { [id]: _old, ...links } = (cms ?? EMPTY).links ?? {};
  const next = field ? { ...links, [id]: field } : links;
  const { links: _gone, ...rest } = { ...EMPTY, ...cms };
  return settled(Object.keys(next).length ? { ...rest, links: next } : rest);
};

export const withList = (
  cms: PageCms | undefined,
  id: string,
  list: CmsList | null
): PageCms | undefined => {
  const { [id]: _old, ...lists } = (cms ?? EMPTY).lists;
  return settled({
    ...EMPTY,
    ...cms,
    lists: list ? { ...lists, [id]: list } : lists,
  });
};

export const withPageOf = (
  cms: PageCms | undefined,
  collectionId: string | null
): PageCms | undefined => {
  const { pageOf: _old, ...rest } = { ...EMPTY, ...cms };
  return settled(collectionId ? { ...rest, pageOf: collectionId } : rest);
};

/** The group whose collection list a layer sits in, nearest first, if any. */
export const listOwnerAround = (
  elements: readonly ReviewConceptElement[],
  id: string,
  lists: Record<string, CmsList>
): string | null => {
  const walk = (
    list: readonly ReviewConceptElement[],
    inside: string | null
  ): string | null | undefined => {
    for (const el of list) {
      if (el.id === id) {
        return inside;
      }
      const here = el.group && lists[el.id] ? el.id : inside;
      const children = [
        ...(el.group?.elements ?? []),
        ...Object.values(el.slots ?? {}).flatMap((s) => s?.elements ?? []),
      ];
      const found = walk(children, here);
      if (found !== undefined) {
        return found;
      }
    }
    return undefined;
  };
  return walk(elements, null) ?? null;
};

/** The collection list a layer sits in, nearest first, if any. */
export const listAround = (
  elements: readonly ReviewConceptElement[],
  id: string,
  lists: Record<string, CmsList>
): CmsList | null => {
  const owner = listOwnerAround(elements, id, lists);
  return owner ? (lists[owner] ?? null) : null;
};

const TEXT_TYPES: CmsFieldType[] = [
  "text",
  "richText",
  "date",
  "number",
  "toggle",
  "link",
  "color",
  // Shown as the referenced item's title (cmsBinding.ts withReferenceTitles).
  "reference",
  "select",
];

/** The fields a layer can show, as choices for a select. */
export const bindableFields = (
  collection: CmsCollection,
  to: CmsBindTarget | "icon" | CardSettingField
): { label: string; value: string }[] => {
  if (to === "text" || to === "image") {
    return bindableFieldsOf(collection, to);
  }
  const types = to === "icon" ? ["icon"] : (CARD_SETTING_FIELD_TYPES[to] ?? []);
  return collection.fields
    .filter((f) => types.includes(f.type))
    .map((f) => ({ label: f.name, value: f.id }));
};

const bindableFieldsOf = (
  collection: CmsCollection,
  to: CmsBindTarget
): { label: string; value: string }[] =>
  to === "text"
    ? [
        { label: "Title", value: "title" },
        ...collection.fields
          .filter((f) => TEXT_TYPES.includes(f.type))
          .flatMap((f) =>
            f.type === "link"
              ? // A link's words and title, before its address.
                [
                  { label: `${f.name} · text`, value: linkTextKey(f.id) },
                  { label: `${f.name} · title`, value: linkTitleKey(f.id) },
                  { label: `${f.name} · address`, value: f.id },
                ]
              : [{ label: f.name, value: f.id }]
          ),
      ]
    : collection.fields
        .filter((f) => f.type === "image")
        .map((f) => ({ label: f.name, value: f.id }));

/** Where a layer can link to from an item. */
export const linkFields = (
  collection: CmsCollection
): { label: string; value: string }[] => [
  { label: "Item page", value: "slug" },
  ...collection.fields
    .filter((f) => f.type === "link")
    .map((f) => ({ label: f.name, value: f.id })),
];

/** What a layer of this kind shows from the CMS, if anything. */
export const targetOf = (kind: string): CmsBindTarget | null => {
  if (kind === "logo" || kind === "avatar" || kind === "image") {
    return "image";
  }
  return kind === "group" ? null : "text";
};

/** A list copy's template: its id without the copy's "~n" suffix. */
export const templateId = (id: string): string => id.split("~")[0] ?? id;

/**
 * Every CMS item as a link choice: "item:<id>", one item's own page
 * whatever the item around the layer (cmsBinding.ts ITEM_LINK).
 */
export const itemLinkOptions = (
  content: CmsContent | null | undefined
): { label: string; value: string }[] =>
  (content?.collections ?? []).flatMap((c) =>
    (content?.items ?? [])
      .filter((i) => i.collectionId === c.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((i) => ({
        label: `${c.name}: ${i.title}${i.status === "published" ? "" : " (draft)"}`,
        value: `${ITEM_LINK}${i.id}`,
      }))
  );
