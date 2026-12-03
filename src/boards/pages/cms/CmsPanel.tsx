import { Database, Plus } from "lucide-react";
import { isSanityCollection } from "../../../../config/sanityCms.js";
import type { SiteCmsValue } from "./SiteCms";
import "./Cms.css";

/**
 * The builder's CMS tab: the site's collections, each opened over the
 * canvas to edit its fields and items, and a way to start a new one.
 */
export function CmsPanel({
  cms,
  onOpen,
}: {
  cms: SiteCmsValue | null;
  onOpen: (id: string) => void;
}) {
  if (!cms) {
    return (
      <p className="page-builder__hint">
        The CMS belongs to a board's site. Open this page from a board to use
        it.
      </p>
    );
  }
  if (!cms.content) {
    return <p className="page-builder__hint">Loading the CMS…</p>;
  }
  const { collections, items } = cms.content;
  return (
    <div className="page-builder__layers">
      {cms.error ? <p className="page-builder__hint">{cms.error}</p> : null}
      {collections.map((c) => (
        <button
          className="page-builder__layer"
          key={c.id}
          onClick={() => onOpen(c.id)}
          type="button"
        >
          <Database aria-hidden size={14} />
          {c.name}
          {isSanityCollection(c) ? (
            <span className="page-builder__hint">Sanity</span>
          ) : null}
          <span className="page-builder__cms-count">
            {items.filter((i) => i.collectionId === c.id).length}
          </span>
        </button>
      ))}
      {collections.length ? null : (
        <p className="page-builder__hint">
          A collection holds content like blog posts or projects. Pages show it
          through collection lists and collection pages.
        </p>
      )}
      <button
        className="page-builder__button"
        onClick={async () => {
          const saved = await cms.saveCollection({
            fields: [],
            name: `Collection ${collections.length + 1}`,
            slug: "",
          });
          if (saved) {
            onOpen(saved.id);
          }
        }}
        type="button"
      >
        <Plus size={14} /> New collection
      </button>
    </div>
  );
}
