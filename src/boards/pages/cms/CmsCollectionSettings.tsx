import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  CMS_FIELD_TYPES,
  type CmsCollection,
  type CmsField,
  type CmsFieldType,
  fieldIdOf,
} from "../../../../config/cmsModel.js";
import type { SiteCmsValue } from "./SiteCms";

/**
 * A collection's settings, apart from its items: its name, the path its
 * item pages are served at, its fields (renamed, reordered, removed, or
 * added), and deleting it.
 */

export const TYPE_LABEL: Record<CmsFieldType, string> = {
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

/** One field: its name to rename, its type, and moves and removal. */
function FieldRow({
  field,
  first,
  last,
  onMove,
  onRemove,
  onRename,
  refName,
}: {
  field: CmsField;
  first: boolean;
  last: boolean;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  onRename: (name: string) => void;
  refName?: string;
}) {
  return (
    <li className="cms-fields__row">
      <input
        aria-label={`Field name: ${field.name}`}
        className="cms-item__input"
        defaultValue={field.name}
        onBlur={(e) => {
          const name = e.target.value.trim();
          if (name && name !== field.name) {
            onRename(name);
          }
        }}
      />
      <span className="cms-fields__type">
        {TYPE_LABEL[field.type]}
        {refName ? ` → ${refName}` : ""}
      </span>
      <button
        aria-label={`Move ${field.name} up`}
        className="cms-button cms-button--icon"
        disabled={first}
        onClick={() => onMove(-1)}
        type="button"
      >
        <ArrowUp aria-hidden size={14} />
      </button>
      <button
        aria-label={`Move ${field.name} down`}
        className="cms-button cms-button--icon"
        disabled={last}
        onClick={() => onMove(1)}
        type="button"
      >
        <ArrowDown aria-hidden size={14} />
      </button>
      <button
        aria-label={`Remove field ${field.name}`}
        className="cms-button cms-button--icon"
        onClick={onRemove}
        type="button"
      >
        <Trash2 aria-hidden size={14} />
      </button>
    </li>
  );
}

/** A new field: its name, its type, and for a reference what it points to. */
function AddField({
  collection,
  others,
  save,
}: {
  collection: CmsCollection;
  others: readonly CmsCollection[];
  save: (next: Partial<CmsCollection>) => void;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState<CmsFieldType>("text");
  const [target, setTarget] = useState(others[0]?.id ?? "");
  const types = CMS_FIELD_TYPES.filter(
    (t) => t !== "reference" || others.length > 0
  );
  return (
    <form
      aria-label="Add field"
      className="cms-fields__add"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) {
          return;
        }
        const ref = type === "reference" ? target || others[0]?.id : undefined;
        save({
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
      <input
        aria-label="New field name"
        className="cms-item__input"
        onChange={(e) => setName(e.target.value)}
        placeholder="New field, like Cover image"
        value={name}
      />
      <select
        aria-label="Type"
        className="cms-item__input"
        onChange={(e) => setType(e.target.value as CmsFieldType)}
        value={type}
      >
        {types.map((t) => (
          <option key={t} value={t}>
            {TYPE_LABEL[t]}
          </option>
        ))}
      </select>
      {type === "reference" ? (
        <select
          aria-label="Points to"
          className="cms-item__input"
          onChange={(e) => setTarget(e.target.value)}
          value={target}
        >
          {others.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      ) : null}
      <button className="cms-button" type="submit">
        <Plus aria-hidden size={14} /> Add field
      </button>
    </form>
  );
}

export function CmsCollectionSettings({
  cms,
  collection,
  onDeleted,
}: {
  cms: SiteCmsValue;
  collection: CmsCollection;
  onDeleted: () => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const others = (cms.content?.collections ?? []).filter(
    (c) => c.id !== collection.id
  );
  const save = (next: Partial<CmsCollection>) =>
    void cms.saveCollection({ ...collection, ...next });
  const { fields } = collection;
  const move = (index: number, by: -1 | 1) => {
    const next = [...fields];
    const [field] = next.splice(index, 1);
    if (field) {
      next.splice(index + by, 0, field);
      save({ fields: next });
    }
  };
  return (
    <div className="cms-settings">
      <section aria-label="Collection" className="cms-card">
        <h3 className="cms-card__title">Collection</h3>
        <label className="cms-settings__field">
          <span>Collection name</span>
          <input
            aria-label="Collection name"
            className="cms-item__input"
            defaultValue={collection.name}
            key={`${collection.id}-name`}
            onBlur={(e) =>
              e.target.value.trim() &&
              e.target.value.trim() !== collection.name &&
              save({ name: e.target.value.trim() })
            }
          />
        </label>
        <label className="cms-settings__field">
          <span>Page path</span>
          <input
            aria-label="Page path"
            className="cms-item__input cms-item__input--mono"
            defaultValue={collection.slug}
            key={`${collection.id}-slug`}
            onBlur={(e) =>
              e.target.value !== collection.slug &&
              save({ slug: e.target.value })
            }
          />
        </label>
        <p className="cms-hint">
          An item's page is at /{collection.slug}/its-slug on a collection page.
        </p>
      </section>
      <section aria-label="Fields" className="cms-card">
        <h3 className="cms-card__title">Fields</h3>
        <p className="cms-hint">
          Every item has a Title and a Slug. These are its other fields.
        </p>
        {fields.length ? (
          <ul className="cms-fields">
            {fields.map((field, index) => (
              <FieldRow
                field={field}
                first={index === 0}
                key={field.id}
                last={index === fields.length - 1}
                onMove={(by) => move(index, by)}
                onRemove={() =>
                  save({ fields: fields.filter((f) => f.id !== field.id) })
                }
                onRename={(name) =>
                  save({
                    fields: fields.map((f) =>
                      f.id === field.id ? { ...f, name } : f
                    ),
                  })
                }
                refName={
                  field.type === "reference"
                    ? others.find((c) => c.id === field.collectionId)?.name
                    : undefined
                }
              />
            ))}
          </ul>
        ) : null}
        <AddField collection={collection} others={others} save={save} />
      </section>
      <section aria-label="Delete collection" className="cms-card">
        <h3 className="cms-card__title">Delete collection</h3>
        {deleting ? (
          <div className="cms-settings__danger">
            <span>
              This deletes {collection.name} and all its items. It can't be
              undone.
            </span>
            <button
              className="cms-button cms-button--danger"
              onClick={async () => {
                await cms.deleteCollection(collection.id);
                onDeleted();
              }}
              type="button"
            >
              Delete {collection.name}
            </button>
            <button
              className="cms-button cms-button--quiet"
              onClick={() => setDeleting(false)}
              type="button"
            >
              Keep it
            </button>
          </div>
        ) : (
          <button
            className="cms-button"
            onClick={() => setDeleting(true)}
            type="button"
          >
            <Trash2 aria-hidden size={14} /> Delete collection…
          </button>
        )}
      </section>
    </div>
  );
}
