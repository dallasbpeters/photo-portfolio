import { ArrowLeft, ExternalLink } from "lucide-react";
import type { CmsCollection, CmsItem } from "../../../../config/cmsModel.js";
import "./Cms.css";

const TYPE_LABEL: Record<string, string> = {
  color: "Color",
  date: "Date",
  image: "Image",
  link: "Link",
  number: "Number",
  reference: "Reference",
  richText: "Rich text",
  text: "Text",
  toggle: "Toggle",
};

/**
 * A collection that comes from Sanity (config/sanityCms.ts), opened over the
 * canvas. Its content is edited in Sanity Studio, so this shows what pages
 * can bind to, and links out to edit it.
 */
export function SanityCollectionView({
  collection,
  items,
  onClose,
}: {
  collection: CmsCollection;
  items: readonly CmsItem[];
  onClose: () => void;
}) {
  return (
    <section
      aria-label={`${collection.name} collection`}
      className="page-builder__cms"
    >
      <header className="page-builder__cms-header">
        <button
          className="page-builder__button"
          onClick={onClose}
          type="button"
        >
          <ArrowLeft size={14} /> Back to page
        </button>
        <strong>{collection.name}</strong>
        {collection.editUrl ? (
          <a
            className="page-builder__button"
            href={collection.editUrl}
            rel="noopener"
            target="_blank"
          >
            <ExternalLink size={14} /> Edit in Sanity
          </a>
        ) : (
          <span className="page-builder__hint">From Sanity</span>
        )}
      </header>
      <section aria-label="Fields" className="page-builder__cms-fields">
        <p className="page-builder__hint">
          This content lives in Sanity. Bind its fields to layers here; change
          the words and pictures in Sanity Studio.
        </p>
        <ul className="page-builder__cms-field-list">
          {collection.fields.map((field) => (
            <li key={field.id}>
              <span>{field.name}</span>
              <span className="page-builder__hint">
                {TYPE_LABEL[field.type] ?? field.type}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Items" className="page-builder__cms-items">
        {items.length ? (
          <ul>
            {items.map((item) => (
              <li key={item.id}>
                {item.editUrl ? (
                  <a
                    className="page-builder__layer"
                    href={item.editUrl}
                    rel="noopener"
                    target="_blank"
                  >
                    {item.title}
                    <ExternalLink aria-hidden size={12} />
                  </a>
                ) : (
                  <span className="page-builder__layer">{item.title}</span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="page-builder__hint">
            No published documents yet. Publish one in Sanity Studio.
          </p>
        )}
      </section>
    </section>
  );
}
