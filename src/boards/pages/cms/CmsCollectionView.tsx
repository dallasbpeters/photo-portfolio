import { ArrowLeft, Plus, Search } from "lucide-react";
import { useState } from "react";
import type { BrandKitDoc } from "../../../../config/brandKit.js";
import type { CmsItem } from "../../../../config/cmsModel.js";
import { isSanityCollection } from "../../../../config/sanityCms.js";
import type { NewItem } from "../../../services/siteCmsService";
import { CmsBatchEdit } from "./CmsBatchEdit";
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
  checked,
  editing,
  items,
  onCheck,
  onNew,
  onPick,
}: {
  checked: ReadonlySet<string>;
  editing: string | null;
  items: readonly CmsItem[];
  onCheck: (ids: string[], on: boolean) => void;
  onNew: () => void;
  onPick: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [show, setShow] = useState<Show>("all");
  const shown = listed(items, query, show);
  const allChecked = shown.length > 0 && shown.every((i) => checked.has(i.id));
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
        <label className="cms-list__all">
          <input
            checked={allChecked}
            onChange={(e) =>
              onCheck(
                shown.map((i) => i.id),
                e.target.checked
              )
            }
            type="checkbox"
          />
          {allChecked ? "Uncheck all shown" : `Check all ${shown.length} shown`}
        </label>
      ) : null}
      {shown.length ? (
        <ul className="cms-list__items">
          {shown.map((item) => (
            <li className="cms-list__row" key={item.id}>
              <label className="cms-list__check">
                <input
                  aria-label={`Check ${item.title || "Untitled"}`}
                  checked={checked.has(item.id)}
                  onChange={(e) => onCheck([item.id], e.target.checked)}
                  type="checkbox"
                />
              </label>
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
  // A new form for each item opened; not when a new item is first saved,
  // so the typing in it carries on.
  const [opened, setOpened] = useState(0);
  const [dirty, setDirty] = useState(false);
  // An item asked for while another has unsaved changes.
  const [waiting, setWaiting] = useState<string | "new" | null>(null);
  // Items checked in the list, for changing many at once.
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const check = (ids: string[], on: boolean) =>
    setChecked((now) => {
      const next = new Set(now);
      for (const id of ids) {
        if (on) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }
      return next;
    });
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
  const batch = items.filter((i) => checked.has(i.id));
  const go = (next: string | "new") => {
    if (dirty && next !== editing) {
      setWaiting(next);
      return;
    }
    setWaiting(null);
    setEditing(next);
    setOpened((n) => n + 1);
  };
  const save = async (draft: NewItem) => {
    const saved = await cms.saveItem(draft);
    if (saved) {
      setEditing((now) => (now === "new" ? saved.id : now));
    }
    return saved;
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
            checked={checked}
            editing={editing}
            items={items}
            onCheck={check}
            onNew={() => go("new")}
            onPick={go}
          />
          <div className="cms__editor">
            {waiting ? (
              <div className="cms__unsaved" role="alert">
                <span>This item can't save until it has a title.</span>
                <button
                  className="cms-button cms-button--quiet"
                  onClick={() => {
                    setDirty(false);
                    setEditing(waiting);
                    setOpened((n) => n + 1);
                    setWaiting(null);
                  }}
                  type="button"
                >
                  Leave it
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
            {batch.length ? (
              <CmsBatchEdit
                brandDoc={brandDoc}
                cms={cms}
                collection={collection}
                items={batch}
                onDone={() => setChecked(new Set())}
              />
            ) : null}
            {!batch.length && editing ? (
              <CmsItemForm
                brandDoc={brandDoc}
                collection={collection}
                item={open}
                items={allItems}
                key={opened}
                // A Select's option typed in the item joins the field.
                onAddOption={(fieldId, option) =>
                  void cms.saveCollection({
                    ...collection,
                    fields: collection.fields.map((f) =>
                      f.id === fieldId
                        ? { ...f, options: [...(f.options ?? []), option] }
                        : f
                    ),
                  })
                }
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
                onDuplicate={async (draft) => {
                  // The copy opens, as an item picked from the list does.
                  const copy = await cms.saveItem(copyOf(draft, items.length));
                  if (copy) {
                    setEditing(copy.id);
                    setOpened((n) => n + 1);
                  }
                }}
                // A Text field made Rich text from the item itself: one
                // press, rather than a trip to Settings.
                onRichText={(fieldId) =>
                  void cms.saveCollection({
                    ...collection,
                    fields: collection.fields.map((f) =>
                      f.id === fieldId ? { ...f, type: "richText" } : f
                    ),
                  })
                }
                onSave={save}
              />
            ) : null}
            {batch.length || editing ? null : (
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
