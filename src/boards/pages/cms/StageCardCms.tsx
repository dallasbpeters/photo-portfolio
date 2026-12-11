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
  const content = useSiteCms()?.content;
  const part = partOf(prop);
  if (!(at && part && content?.collections.length)) {
    return <>{children}</>;
  }
  const binding = at.editor.page.cms?.sections?.[at.section.id];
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
          <span>{STAGE_CMS_LABELS[part]}</span>
          <p className="stage-cms__value">
            <Database aria-hidden size={13} />
            <span>
              {typeof shown === "string" && shown
                ? shown
                : `${fieldName} is empty in ${item?.title ?? "the item"}`}
            </span>
          </p>
        </div>
      ) : (
        children
      )}
      <SectionFieldCms
        editor={at.editor}
        label={`${STAGE_CMS_LABELS[part]} from the CMS`}
        part={part}
        section={at.section}
      />
    </div>
  );
}
