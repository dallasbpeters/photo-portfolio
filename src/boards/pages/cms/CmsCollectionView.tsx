import { ArrowLeft, Plus, Search } from "lucide-react";
import { useState } from "react";
import type { BrandKitDoc } from "../../../../config/brandKit.js";
import type { CmsItem } from "../../../../config/cmsModel.js";
import { isSanityCollection } from "../../../../config/sanityCms.js";
import type { NewItem } from "../../../services/siteCmsService";
import { CmsCollectionSettings } from "./CmsCollectionSettings";
import { CmsItemForm } from "./CmsItemForm";
import { SanityCollectionView } from "./SanityCollectionView";
import type { SiteCmsValue } from "./SiteCms";
import "./Cms.css";

/**
 * A collection opened over the canvas. Items: a searchable, filterable list
 * beside the chosen item's editor. Settings: the collection's name, its page
 * path and its fields, kept apart from the writing.
 */

type Tab = "items" | "settings";
type Show = "all" | "published" | "draft";

const SHOWS: { label: string; value: Show }[] = [
  { label: "All", value: "all" },
  { label: "Published", value: "published" },
  { label: "Drafts", value: "draft" },
];

const listed = (items: readonly CmsItem[], query: string, show: Show) => {
  const words = query.trim().toLowerCase();
  return items.filter(
    (item) =>
      (show === "all" || item.status === show) &&
      (!words ||
        item.title.toLowerCase().includes(words) ||
        item.slug.includes(words))
  );
};

/** The items: search, a status filter, and one row per item. */
function ItemList({
  editing,
  items,
  onNew,
  onPick,
}: {
  editing: string | null;
  items: readonly CmsItem[];
  onNew: () => void;
  onPick: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [show, setShow] = useState<Show>("all");
  const shown = listed(items, query, show);
  return (
    <section aria-label="Items" className="cms-list">
      <button
        className="cms-button cms-button--primary cms-list__new"
        onClick={onNew}
        type="button"
      >
        <Plus aria-hidden size={14} /> New item
      </button>
      <label className="cms-list__search">
        <Search aria-hidden size={14} />
        <input
          aria-label="Search items"
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search"
          type="search"
          value={query}
        />
      </label>
      <fieldset aria-label="Show" className="cms-list__show">
        {SHOWS.map((s) => (
          <label className="cms-list__chip" key={s.value}>
            <input
              checked={show === s.value}
              name="cms-list-show"
              onChange={() => setShow(s.value)}
              type="radio"
              value={s.value}
            />
            {s.label}
            <span className="cms-list__count">
              {s.value === "all"
                ? items.length
                : items.filter((i) => i.status === s.value).length}
            </span>
          </label>
        ))}
      </fieldset>
      {shown.length ? (
        <ul className="cms-list__items">
          {shown.map((item) => (
            <li key={item.id}>
              <button
                aria-pressed={editing === item.id}
                className="cms-list__item"
                onClick={() => onPick(item.id)}
                type="button"
              >
                <span className="cms-list__title">
                  {item.title || "Untitled"}
                </span>
                <span className="cms-list__state" data-status={item.status}>
                  {item.status === "published" ? "Published" : "Draft"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cms-hint">
          {items.length ? "No items match." : "No items yet."}
        </p>
      )}
    </section>
  );
}

/** A copy of an item, as a new draft with its own title and slug. */
const copyOf = (draft: NewItem, count: number): NewItem => {
  const { id: _id, ...rest } = draft;
  return {
    ...rest,
    slug: draft.slug ? `${draft.slug}-copy` : "",
    sortOrder: count,
    status: "draft",
    title: `${draft.title} copy`,
  };
};

export function CmsCollectionView({
  brandDoc,
  cms,
  collectionId,
  onClose,
}: {
  /** The page's brand kit, for the image picker. */
  brandDoc?: BrandKitDoc | null;
  cms: SiteCmsValue;
  collectionId: string;
  onClose: () => void;
}) {
  const collection = cms.content?.collections.find(
    (c) => c.id === collectionId
  );
  // A collection with no fields yet opens on its Settings, to give it some.
  const [tab, setTab] = useState<Tab>(() =>
    collection?.fields.length ? "items" : "settings"
  );
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [dirty, setDirty] = useState(false);
  // An item asked for while another has unsaved changes.
  const [waiting, setWaiting] = useState<string | "new" | null>(null);
  if (!collection) {
    return null;
  }
  const allItems = cms.content?.items ?? [];
  if (isSanityCollection(collection)) {
    return (
      <SanityCollectionView
        collection={collection}
        items={allItems.filter((i) => i.collectionId === collection.id)}
        onClose={onClose}
      />
    );
  }
  const items = allItems
    .filter((i) => i.collectionId === collection.id)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const open = items.find((i) => i.id === editing) ?? null;
  const go = (next: string | "new") => {
    if (dirty && next !== editing) {
      setWaiting(next);
      return;
    }
    setWaiting(null);
    setEditing(next);
  };
  const save = async (draft: NewItem) => {
    const saved = await cms.saveItem(draft);
    if (saved) {
      setDirty(false);
      setEditing(saved.id);
    }
  };
  return (
    <section
      aria-label={`${collection.name} collection`}
      className="page-builder__cms cms"
    >
      <header className="cms__head">
        <button
          className="cms-button cms-button--quiet"
          onClick={onClose}
          type="button"
        >
          <ArrowLeft aria-hidden size={14} /> Back to page
        </button>
        <strong className="cms__name">{collection.name}</strong>
        <div aria-label="Collection" className="cms__tabs" role="tablist">
          {(["items", "settings"] as const).map((name) => (
            <button
              aria-selected={tab === name}
              className="cms__tab"
              key={name}
              onClick={() => setTab(name)}
              role="tab"
              type="button"
            >
              {name === "items" ? `Items (${items.length})` : "Settings"}
            </button>
          ))}
        </div>
      </header>
      {tab === "settings" ? (
        <CmsCollectionSettings
          cms={cms}
          collection={collection}
          onDeleted={onClose}
        />
      ) : (
        <div className="cms__body">
          <ItemList
            editing={editing}
            items={items}
            onNew={() => go("new")}
            onPick={go}
          />
          <div className="cms__editor">
            {waiting ? (
              <div className="cms__unsaved" role="alert">
                <span>This item has unsaved changes.</span>
                <button
                  className="cms-button cms-button--quiet"
                  onClick={() => {
                    setDirty(false);
                    setEditing(waiting);
                    setWaiting(null);
                  }}
                  type="button"
                >
                  Discard them
                </button>
                <button
                  className="cms-button cms-button--quiet"
                  onClick={() => setWaiting(null)}
                  type="button"
                >
                  Keep editing
                </button>
              </div>
            ) : null}
            {editing ? (
              <CmsItemForm
                brandDoc={brandDoc}
                collection={collection}
                item={open}
                items={allItems}
                key={editing}
                onDelete={
                  open
                    ? async () => {
                        await cms.deleteItem(open.id);
                        setDirty(false);
                        setEditing(null);
                      }
                    : undefined
                }
                onDirty={setDirty}
                onDuplicate={(draft) => void save(copyOf(draft, items.length))}
                onSave={save}
              />
            ) : (
              <div className="cms__empty">
                <p>Pick an item to edit it, or start a new one.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
