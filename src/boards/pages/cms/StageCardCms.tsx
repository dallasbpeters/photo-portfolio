import { Database } from "lucide-react";
import { createContext, type ReactNode, useContext } from "react";
import { fieldValue } from "../../../../config/cmsModel.js";
import {
  type SectionCmsPart,
  STAGE_CMS_LABELS,
  STAGE_CMS_PROPS,
  sectionItem,
} from "../../../../config/cmsSections.js";
import type { PageContentSection } from "../../../../config/pageSections.js";
import type { usePageCanvas } from "../usePageCanvas";
import { SectionFieldCms } from "./SectionFieldCms";
import { useSiteCms } from "./SiteCms";

/**
 * The Stage header's opening card in the CMS, field by field, as Framer
 * connects a field: under each of its words, picture and button, where it
 * comes from (typed, or a field of a CMS item); once connected, the field
 * shows the item's value rather than a box of typed words that no longer
 * shows anywhere (cmsSections.ts fills the card from the item).
 */

interface StageCardCms {
  editor: ReturnType<typeof usePageCanvas>;
  section: PageContentSection;
}

/** Set around the opening card's fields (StageHeaderFields). */
export const StageCardCmsContext = createContext<StageCardCms | null>(null);

/** The CMS part a card setting is filled by, if any. */
const partOf = (prop: string): SectionCmsPart | undefined =>
  (Object.entries(STAGE_CMS_PROPS) as [SectionCmsPart, string][]).find(
    ([, p]) => p === prop
  )?.[0];

/** A card setting's field, with its CMS connection under it. */
export function StageCardCmsField({
  children,
  prop,
}: {
  children: ReactNode;
  prop: string;
}) {
  const at = useContext(StageCardCmsContext);
  const part = partOf(prop);
  if (!(at && part)) {
    return <>{children}</>;
  }
  return (
    <CmsBoundField
      editor={at.editor}
      label={STAGE_CMS_LABELS[part] ?? part}
      part={part}
      section={at.section}
    >
      {children}
    </CmsBoundField>
  );
}

/**
 * Any field a CMS item can fill (a Stage card's, a Story chapter's): the
 * field, or once connected the item's value, and under it where it comes
 * from.
 */
export function CmsBoundField({
  bindingKey,
  children,
  editor,
  label,
  part,
  section,
}: {
  /** Where its connection is kept: the section's id, or a chapter's key. */
  bindingKey?: string;
  children: ReactNode;
  editor: ReturnType<typeof usePageCanvas>;
  label: string;
  part: SectionCmsPart;
  section: PageContentSection;
}) {
  const content = useSiteCms()?.content;
  if (!content?.collections.length) {
    return <>{children}</>;
  }
  const binding = editor.page.cms?.sections?.[bindingKey ?? section.id];
  const field = binding?.fields[part];
  const item = binding && field ? sectionItem(binding, content, null) : null;
  const shown = item ? fieldValue(item, field ?? "") : null;
  const collection = content.collections.find(
    (c) => c.id === item?.collectionId
  );
  const fieldName =
    collection?.fields.find((f) => f.id === field)?.name ??
    (field === "title" ? "Title" : field);
  return (
    <div className="stage-cms">
      {field ? (
        // Connected: the item's value, not the typed words it replaces.
        <div className="page-builder__field stage-cms__bound">
          <span>{label}</span>
          <p className="stage-cms__value">
            <Database aria-hidden size={13} />
            <span>
              {typeof shown === "string" && shown
                ? plainText(shown)
                : `${fieldName} is empty in ${item?.title ?? "the item"}`}
            </span>
          </p>
        </div>
      ) : (
        children
      )}
      <SectionFieldCms
        bindingKey={bindingKey}
        editor={editor}
        label={`${label} from the CMS`}
        part={part}
        section={section}
      />
    </div>
  );
}

/** Rich text's words, without its markup, for the connected field's box. */
const TAGS = /<[^>]+>/g;
const SPACES = /\s+/g;
const plainText = (html: string) =>
  html.replace(TAGS, " ").replace(SPACES, " ").trim();
