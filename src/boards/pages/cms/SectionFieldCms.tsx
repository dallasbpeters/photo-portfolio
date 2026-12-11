import type { PageCms } from "../../../../config/cmsBinding.js";
import type { CmsCollection } from "../../../../config/cmsModel.js";
import {
  SECTION_CMS_LABELS,
  type SectionCms,
  type SectionCmsPart,
} from "../../../../config/cmsSections.js";
import type { PageContentSection } from "../../../../config/pageSections.js";
import { PageSelect } from "../PageFields";
import type { usePageCanvas } from "../usePageCanvas";
import { bindableFields, linkFields } from "./cmsEdit";
import { useSiteCms } from "./SiteCms";

/**
 * A section field's CMS connection, under the field itself (SectionFields):
 * typed, or a field of the item the section shows. A section showing no
 * item yet lists the page's item and each collection's first item too, so
 * one choice both picks the item and connects the field.
 */

type Editor = ReturnType<typeof usePageCanvas>;

const TYPED = "__typed";
/** The page's own item, as a source in a choice's value. */
const PAGE = "page";

const fieldsFor = (collection: CmsCollection, part: SectionCmsPart) => {
  if (part === "link") {
    return linkFields(collection);
  }
  return bindableFields(collection, part === "image" ? "image" : "text");
};

const withBinding = (
  cms: PageCms | undefined,
  id: string,
  binding: SectionCms | null
): PageCms | undefined => {
  const { [id]: _old, ...rest } = cms?.sections ?? {};
  const sections = binding ? { ...rest, [id]: binding } : rest;
  const { sections: _s, ...without }: PageCms = {
    bindings: {},
    lists: {},
    ...cms,
  };
  return Object.keys(sections).length ? { ...without, sections } : without;
};

export function SectionFieldCms({
  bindingKey,
  editor,
  label: named,
  part,
  section,
}: {
  /** Where its connection is kept: the section's id, or a chapter's key. */
  bindingKey?: string;
  editor: Editor;
  /** Its name, where the part has another (a Stage card's Title). */
  label?: string;
  part: SectionCmsPart;
  section: PageContentSection;
}) {
  const cms = useSiteCms();
  const collections = cms?.content?.collections ?? [];
  if (!(cms && collections.length)) {
    return null;
  }
  const own = editor.page.cms;
  const key = bindingKey ?? section.id;
  const binding = own?.sections?.[key];
  const pageOf = own?.pageOf;
  const sourceId = binding ? (binding.collectionId ?? pageOf) : undefined;
  const source = collections.find((c) => c.id === sourceId);
  const label = named ?? `${SECTION_CMS_LABELS[part]} from CMS`;
  const save = (next: SectionCms | null) =>
    editor.setCms(withBinding(own, key, next));

  if (binding && source) {
    return (
      <PageSelect
        label={label}
        onChange={(field) => {
          const { [part]: _old, ...fields } = binding.fields;
          save({
            ...binding,
            fields: field === TYPED ? fields : { ...fields, [part]: field },
          });
        }}
        options={[
          { label: "Typed above", value: TYPED },
          ...fieldsFor(source, part),
        ]}
        value={binding.fields[part] ?? TYPED}
      />
    );
  }
  // No item yet: each choice names where the item comes from as well.
  const pageCollection = collections.find((c) => c.id === pageOf);
  const options = [
    { label: "Typed above", value: TYPED },
    ...(pageCollection
      ? fieldsFor(pageCollection, part).map((f) => ({
          label: `This page's item: ${f.label}`,
          value: `${PAGE}|${f.value}`,
        }))
      : []),
    ...collections.flatMap((c) =>
      fieldsFor(c, part).map((f) => ({
        label: `${c.name} (first item): ${f.label}`,
        value: `${c.id}|${f.value}`,
      }))
    ),
  ];
  return (
    <PageSelect
      label={label}
      onChange={(choice) => {
        if (choice === TYPED) {
          return;
        }
        const [from = "", field = ""] = choice.split("|");
        save(
          from === PAGE
            ? { fields: { [part]: field } }
            : { collectionId: from, fields: { [part]: field }, pick: "first" }
        );
      }}
      options={options}
      value={TYPED}
    />
  );
}
