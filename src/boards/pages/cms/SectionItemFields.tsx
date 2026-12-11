import type { PageCms } from "../../../../config/cmsBinding.js";
import {
  SECTION_CMS_LABELS,
  SECTION_CMS_PARTS,
  type SectionCms,
  type SectionCmsPart,
} from "../../../../config/cmsSections.js";
import type { PageContentSection } from "../../../../config/pageSections.js";
import { PageSelect } from "../PageFields";
import { PageSection } from "../PageSection";
import type { usePageCanvas } from "../usePageCanvas";
import { bindableFields, linkFields } from "./cmsEdit";
import { useSiteCms } from "./SiteCms";

/**
 * A section showing a CMS item (config/cmsSections.ts): which item, and the
 * field for each of its words, its background and its link. A hero showing
 * the featured article, say. Its components read the same item.
 */

type Editor = ReturnType<typeof usePageCanvas>;

const NONE = "__none";
const PAGE = "__page";

/** The parts connected here, rather than under their own fields. */
const partsHere = (section: PageContentSection): SectionCmsPart[] =>
  // A Stage header's card connects each part under its own field
  // (StageCardCms.tsx), as a section's words do.
  section.placement === "stage" || section.placement === "story"
    ? []
    : SECTION_CMS_PARTS.filter((part) => part === "image");

const withSectionCms = (
  cms: PageCms | undefined,
  id: string,
  binding: SectionCms | null
): PageCms | undefined => {
  const { [id]: _old, ...rest } = cms?.sections ?? {};
  const sections = binding ? { ...rest, [id]: binding } : rest;
  const base: PageCms = { bindings: {}, lists: {}, ...cms };
  const { sections: _s, ...without } = base;
  return Object.keys(sections).length ? { ...without, sections } : without;
};

export function SectionItemFields({
  bindingKey,
  editor,
  section,
  title = "Shows a CMS item",
}: {
  /** Where its connection is kept: the section's id, or a chapter's key. */
  bindingKey?: string;
  editor: Editor;
  section: PageContentSection;
  title?: string;
}) {
  const key = bindingKey ?? section.id;
  const cms = useSiteCms();
  const collections = cms?.content?.collections ?? [];
  if (!(cms && collections.length)) {
    return null;
  }
  const own = editor.page.cms;
  const binding = own?.sections?.[key];
  const pageOf = own?.pageOf;
  const sourceId = binding ? (binding.collectionId ?? pageOf) : undefined;
  const source = collections.find((c) => c.id === sourceId);
  const items = (cms.content?.items ?? []).filter(
    (i) => i.collectionId === binding?.collectionId && i.status === "published"
  );
  const save = (next: SectionCms | null) =>
    editor.setCms(withSectionCms(own, key, next));
  const shows = binding ? (binding.collectionId ?? PAGE) : NONE;
  const setPart = (part: SectionCmsPart, field: string) => {
    if (!binding) {
      return;
    }
    const { [part]: _old, ...fields } = binding.fields;
    save({
      ...binding,
      fields: field === NONE ? fields : { ...fields, [part]: field },
    });
  };
  const choices = (part: SectionCmsPart) => {
    if (!source) {
      return [];
    }
    if (part === "link") {
      return linkFields(source);
    }
    return bindableFields(source, part === "image" ? "image" : "text");
  };
  return (
    <PageSection open title={title}>
      <PageSelect
        label="Shows"
        onChange={(value) => {
          if (value === NONE) {
            save(null);
          } else if (value === PAGE) {
            save({ fields: binding?.fields ?? {} });
          } else {
            save({ collectionId: value, fields: {}, pick: "first" });
          }
        }}
        options={[
          { label: "Its own words", value: NONE },
          ...(pageOf ? [{ label: "This page's item", value: PAGE }] : []),
          ...collections.map((c) => ({
            label: `An item of ${c.name}`,
            value: c.id,
          })),
        ]}
        value={shows}
      />
      {binding?.collectionId ? (
        <PageSelect
          label="Which item"
          onChange={(pick) => save({ ...binding, pick })}
          options={[
            { label: "The first published", value: "first" },
            { label: "The first featured", value: "featured" },
            ...items.map((i) => ({ label: i.title, value: i.id })),
          ]}
          value={binding.pick ?? "first"}
        />
      ) : null}
      {binding && source
        ? // A section's words and link connect under their own fields above,
          // so only its background picture is here; a Stage header's card
          // has no such connections, so each of its parts is (cmsSections.ts).
          partsHere(section).map((part) => (
            <PageSelect
              key={part}
              label={`${SECTION_CMS_LABELS[part]} from`}
              onChange={(field) => setPart(part, field)}
              options={[{ label: "Designed", value: NONE }, ...choices(part)]}
              value={binding.fields[part] ?? NONE}
            />
          ))
        : null}
      {binding ? (
        <p className="page-builder__hint">
          The section's components read this item too: set their fields in the
          CMS group above.
        </p>
      ) : null}
    </PageSection>
  );
}
