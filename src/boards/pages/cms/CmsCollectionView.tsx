import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  CMS_FIELD_TYPES,
  type CmsCollection,
  type CmsFieldType,
  fieldIdOf,
} from "../../../../config/cmsModel.js";
import { isSanityCollection } from "../../../../config/sanityCms.js";
import { Input } from "../../../components/ui/input";
import { PageField, PageSelect } from "../PageFields";
import { CmsItemForm } from "./CmsItemForm";
import { SanityCollectionView } from "./SanityCollectionView";
import type { SiteCmsValue } from "./SiteCms";
import "./Cms.css";

const TYPE_LABEL: Record<CmsFieldType, string> = {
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

/** The collection's shape: its name, path and fields. */
function CollectionFields({
  cms,
  collection,
}: {
  cms: SiteCmsValue;
  collection: CmsCollection;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState<CmsFieldType>("text");
  const others = (cms.content?.collections ?? []).filter(
    (c) => c.id !== collection.id
  );
  const save = (next: Partial<CmsCollection>) =>
    cms.saveCollection({ ...collection, ...next });
  return (
    <section aria-label="Fields" className="page-builder__cms-fields">
      <div className="page-builder__numbers">
        <PageField label="Collection name">
          <Input
            aria-label="Collection name"
            defaultValue={collection.name}
            key={`${collection.id}-name`}
            onBlur={(e) =>
              e.target.value.trim() !== collection.name &&
              save({ name: e.target.value })
            }
            size="sm"
            tone="board"
          />
        </PageField>
        <PageField label="Page path">
          <Input
            aria-label="Page path"
            defaultValue={collection.slug}
            face="mono"
            key={`${collection.id}-slug`}
            onBlur={(e) =>
              e.target.value !== collection.slug &&
              save({ slug: e.target.value })
            }
            size="sm"
            tone="board"
          />
        </PageField>
      </div>
      <ul className="page-builder__cms-field-list">
        {collection.fields.map((field) => (
          <li key={field.id}>
            <span>{field.name}</span>
            <span className="page-builder__hint">{TYPE_LABEL[field.type]}</span>
            <button
              aria-label={`Remove field ${field.name}`}
              className="page-builder__icon-button"
              onClick={() =>
                save({
                  fields: collection.fields.filter((f) => f.id !== field.id),
                })
              }
              type="button"
            >
              <Trash2 size={14} />
            </button>
          </li>
        ))}
      </ul>
      <form
        aria-label="Add field"
        className="page-builder__cms-add-field"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) {
            return;
          }
          const ref = type === "reference" ? others[0]?.id : undefined;
          void save({
            fields: [
              ...collection.fields,
              {
                id: fieldIdOf(name),
                name: name.trim(),
                type,
                ...(ref ? { collectionId: ref } : {}),
              },
            ],
          });
          setName("");
        }}
      >
        <PageField label="New field">
          <Input
            aria-label="New field name"
            onChange={(e) => setName(e.target.value)}
            placeholder="Cover image"
            size="sm"
            tone="board"
            value={name}
          />
        </PageField>
        <PageSelect
          label="Type"
          onChange={(next) => setType(next as CmsFieldType)}
          options={CMS_FIELD_TYPES.filter(
            (t) => t !== "reference" || others.length > 0
          ).map((t) => ({ label: TYPE_LABEL[t], value: t }))}
          value={type}
        />
        <button className="page-builder__button" type="submit">
          <Plus size={14} /> Add field
        </button>
      </form>
    </section>
  );
}

/**
 * A collection opened over the canvas, as Framer's CMS view: its fields on
 * top, its items as a list, and the chosen item's form beside it.
 */
export function CmsCollectionView({
  cms,
  collectionId,
  onClose,
}: {
  cms: SiteCmsValue;
  collectionId: string;
  onClose: () => void;
}) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const collection = cms.content?.collections.find(
    (c) => c.id === collectionId
  );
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
        <button
          className="page-builder__button"
          onClick={async () => {
            await cms.deleteCollection(collection.id);
            onClose();
          }}
          type="button"
        >
          <Trash2 size={14} /> Delete collection
        </button>
      </header>
      <CollectionFields cms={cms} collection={collection} />
      <div className="page-builder__cms-body">
        <section aria-label="Items" className="page-builder__cms-items">
          <button
            className="page-builder__button"
            onClick={() => setEditing("new")}
            type="button"
          >
            <Plus size={14} /> New item
          </button>
          {items.length ? (
            <ul>
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    aria-pressed={editing === item.id}
                    className="page-builder__layer"
                    onClick={() => setEditing(item.id)}
                    type="button"
                  >
                    {item.title}
                    <span>
                      {item.status === "published" ? "Published" : "Draft"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="page-builder__hint">No items yet.</p>
          )}
        </section>
        {editing ? (
          <CmsItemForm
            collection={collection}
            item={open}
            items={allItems}
            key={editing}
            onDelete={
              open
                ? async () => {
                    await cms.deleteItem(open.id);
                    setEditing(null);
                  }
                : undefined
            }
            onSave={async (draft) => {
              const saved = await cms.saveItem(draft);
              if (saved) {
                setEditing(saved.id);
              }
            }}
          />
        ) : null}
      </div>
    </section>
  );
}
