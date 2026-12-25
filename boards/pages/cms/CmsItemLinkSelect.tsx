import { PageSelect } from "../PageFields";
import { useSiteCms } from "./SiteCms";

/**
 * A link to one CMS item's own page (config/cmsLinks.ts), chosen by its
 * collection and title. Nothing outside a board, where there is no CMS.
 */

const NONE = "__none";

export function CmsItemLinkSelect({
  label = "Or a CMS item",
  onChange,
  value,
}: {
  label?: string;
  /** The item's id, or null for none. */
  onChange: (itemId: string | null) => void;
  value: string | null;
}) {
  const cms = useSiteCms();
  const content = cms?.content;
  if (!content?.items.length) {
    return null;
  }
  const options = content.collections.flatMap((c) =>
    content.items
      .filter((i) => i.collectionId === c.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((i) => ({
        label: `${c.name}: ${i.title}${i.status === "published" ? "" : " (draft)"}`,
        value: i.id,
      }))
  );
  return (
    <PageSelect
      label={label}
      onChange={(id) => onChange(id === NONE ? null : id)}
      options={[{ label: "No CMS item", value: NONE }, ...options]}
      value={value ?? NONE}
    />
  );
}
