import { useState } from "react";
import type {
  CmsCollection,
  CmsField,
  CmsItem,
  CmsValue,
} from "../../../../config/cmsModel.js";
import { Input } from "../../../components/ui/input";
import type { NewItem } from "../../../services/siteCmsService";
import { PageField, PageSelect } from "../PageFields";

const NONE = "__none";

/** One field's input, by its type. */
function FieldInput({
  field,
  items,
  onChange,
  value,
}: {
  field: CmsField;
  items: readonly CmsItem[];
  onChange: (value: CmsValue) => void;
  value: CmsValue;
}) {
  const text = typeof value === "string" ? value : "";
  switch (field.type) {
    case "richText":
      return (
        <PageField label={field.name}>
          <textarea
            aria-label={field.name}
            className="page-builder__cms-textarea"
            onChange={(e) => onChange(e.target.value || null)}
            rows={6}
            value={text}
          />
        </PageField>
      );
    case "toggle":
      return (
        <label className="page-builder__cms-toggle">
          <input
            checked={value === true}
            onChange={(e) => onChange(e.target.checked)}
            type="checkbox"
          />
          {field.name}
        </label>
      );
    case "number":
      return (
        <PageField label={field.name}>
          <Input
            aria-label={field.name}
            face="numeric"
            onChange={(e) =>
              onChange(e.target.value === "" ? null : Number(e.target.value))
            }
            size="sm"
            tone="board"
            type="number"
            value={typeof value === "number" ? value : ""}
          />
        </PageField>
      );
    case "reference":
      return (
        <PageSelect
          label={field.name}
          onChange={(id) => onChange(id === NONE ? null : id)}
          options={[
            { label: "None", value: NONE },
            ...items
              .filter((i) => i.collectionId === field.collectionId)
              .map((i) => ({ label: i.title, value: i.id })),
          ]}
          value={text || NONE}
        />
      );
    default:
      return (
        <PageField label={field.name}>
          <Input
            aria-label={field.name}
            onChange={(e) => onChange(e.target.value || null)}
            placeholder={
              field.type === "image" || field.type === "link"
                ? "https://"
                : undefined
            }
            size="sm"
            tone="board"
            type={
              { color: "color", date: "date" }[field.type as string] ?? "text"
            }
            value={field.type === "date" ? text.slice(0, 10) : text}
          />
          {field.type === "image" && text ? (
            <img
              alt=""
              className="page-builder__cms-thumb"
              height={96}
              src={text}
              width={160}
            />
          ) : null}
        </PageField>
      );
  }
}

/**
 * An item's title, slug, fields and whether it is published. Changes are
 * kept here until Save, so a half-typed slug never reaches the site.
 */
export function CmsItemForm({
  collection,
  item,
  items,
  onDelete,
  onSave,
}: {
  collection: CmsCollection;
  item: CmsItem | null;
  items: readonly CmsItem[];
  onDelete?: () => void;
  onSave: (item: NewItem) => Promise<unknown>;
}) {
  const [draft, setDraft] = useState<NewItem>(
    item ?? {
      collectionId: collection.id,
      slug: "",
      sortOrder: items.length,
      status: "draft",
      title: "",
      values: {},
    }
  );
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    await onSave(draft);
    setBusy(false);
  };
  return (
    <form
      aria-label={item ? `Edit ${item.title}` : "New item"}
      className="page-builder__cms-form"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <PageField label="Title">
        <Input
          aria-label="Title"
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          size="sm"
          tone="board"
          value={draft.title}
        />
      </PageField>
      <PageField label="Slug">
        <Input
          aria-label="Slug"
          face="mono"
          onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
          placeholder="From the title"
          size="sm"
          tone="board"
          value={draft.slug}
        />
      </PageField>
      {collection.fields.map((field) => (
        <FieldInput
          field={field}
          items={items}
          key={field.id}
          onChange={(value) =>
            setDraft({
              ...draft,
              values: { ...draft.values, [field.id]: value },
            })
          }
          value={draft.values[field.id] ?? null}
        />
      ))}
      <label className="page-builder__cms-toggle">
        <input
          checked={draft.status === "published"}
          onChange={(e) =>
            setDraft({
              ...draft,
              status: e.target.checked ? "published" : "draft",
            })
          }
          type="checkbox"
        />
        Published
      </label>
      <div className="page-builder__row">
        <button
          className="page-builder__button"
          disabled={busy || !draft.title.trim()}
          type="submit"
        >
          {item ? "Save item" : "Add item"}
        </button>
        {onDelete ? (
          <button
            className="page-builder__button"
            onClick={onDelete}
            type="button"
          >
            Delete item
          </button>
        ) : null}
      </div>
    </form>
  );
}
