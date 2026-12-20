import { Copy, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { BrandKitDoc } from "../../../../config/brandKit.js";
import {
  type CmsCollection,
  type CmsField,
  type CmsItem,
  type CmsValue,
  imageStudioKey,
} from "../../../../config/cmsModel.js";
import { slugify } from "../../../../config/pageRoute.js";
import { IconPicker } from "../../../cms/IconPicker";
import type { NewItem } from "../../../services/siteCmsService";
import { ColorWell } from "../../ColorWell";
import { isTransparent } from "../../drawing/drawing";
import { CmsImageField } from "./CmsImageField";
import { CmsLinkWords } from "./CmsLinkWords";
import { CmsReferencesField } from "./CmsReferencesField";
import { CmsRichEditor } from "./CmsRichEditor";
import { CmsSelectField } from "./CmsSelectField";
import { LinkPicker } from "./LinkPicker";

/**
 * One item, edited as a document: a large title, the slug it is served at
 * (made from the title until it is typed), each field in its own row, and
 * an action bar that says whether it is published and whether it is saved.
 * It saves itself a moment after the typing stops (⌘S saves at once), and
 * when another item is opened; a new item is added once it has a title.
 */

const NONE = "";
/** How long after the last change the item saves itself. */
const AUTOSAVE_MS = 800;

/** One field's control, by its type. */
export function FieldInput({
  brandDoc,
  field,
  items,
  onAddOption,
  onChange,
  onStudio,
  studio,
  value,
}: {
  brandDoc?: BrandKitDoc | null;
  field: CmsField;
  items: readonly CmsItem[];
  /** A Select's new option, added to the field from the item. */
  onAddOption?: (option: string) => void;
  onChange: (value: CmsValue) => void;
  /** An image field's Studio recipe (cmsModel.ts imageStudioKey). */
  onStudio?: (json: string | null) => void;
  studio?: CmsValue;
  value: CmsValue;
}) {
  const text = typeof value === "string" ? value : "";
  switch (field.type) {
    case "richText":
      return (
        <CmsRichEditor label={field.name} onChange={onChange} value={text} />
      );
    case "toggle":
      return (
        <label className="cms-item__switch">
          <input
            aria-label={field.name}
            checked={value === true}
            onChange={(e) => onChange(e.target.checked)}
            type="checkbox"
          />
          <span>{value === true ? "On" : "Off"}</span>
        </label>
      );
    case "number":
      return (
        <input
          aria-label={field.name}
          className="cms-item__input cms-item__input--number"
          onChange={(e) =>
            onChange(e.target.value === "" ? null : Number(e.target.value))
          }
          type="number"
          value={typeof value === "number" ? value : ""}
        />
      );
    case "references":
      return (
        <CmsReferencesField
          field={field}
          items={items}
          onChange={onChange}
          value={value}
        />
      );
    case "reference":
      return (
        <select
          aria-label={field.name}
          className="cms-item__input"
          onChange={(e) => onChange(e.target.value || null)}
          value={text || NONE}
        >
          <option value={NONE}>None</option>
          {items
            .filter((i) => i.collectionId === field.collectionId)
            .map((i) => (
              <option key={i.id} value={i.id}>
                {i.title}
              </option>
            ))}
        </select>
      );
    case "select":
      return (
        <CmsSelectField
          field={field}
          onAddOption={onAddOption}
          onChange={onChange}
          value={text}
        />
      );
    case "color":
      // The builder's own picker, with the brand's swatches. A plain color,
      // never a palette token: an item is read by the live site as is.
      return (
        <span className="cms-item__color">
          <ColorWell
            allowNone
            label={field.name}
            noVars
            onChange={(color) => onChange(isTransparent(color) ? null : color)}
            value={text || "transparent"}
          />
          <span className="cms-item__color-value">{text || "None"}</span>
        </span>
      );
    case "image":
      return (
        <CmsImageField
          brandDoc={brandDoc}
          label={field.name}
          onChange={onChange}
          onStudio={onStudio}
          studio={typeof studio === "string" ? studio : undefined}
          value={text}
        />
      );
    case "text":
      // Grows with what is written; Enter breaks a line, as words want.
      return (
        <textarea
          aria-label={field.name}
          className="cms-item__input cms-item__input--text"
          onChange={(e) => onChange(e.target.value || null)}
          rows={1}
          value={text}
        />
      );
    case "icon":
      // The page's own icon set: what a layer draws, so it shows on the site.
      return (
        <IconPicker
          inline
          label={field.name}
          onChange={(icon) => onChange(icon)}
          size="sm"
          value={text || null}
        />
      );
    case "link":
      return (
        <LinkPicker
          label={field.name}
          onChange={(href) => onChange(href)}
          value={text}
        />
      );
    default:
      return (
        <input
          aria-label={field.name}
          className="cms-item__input"
          onChange={(e) => onChange(e.target.value || null)}
          type={field.type === "date" ? "date" : "text"}
          value={field.type === "date" ? text.slice(0, 10) : text}
        />
      );
  }
}

const blank = (collection: CmsCollection, count: number): NewItem => ({
  collectionId: collection.id,
  slug: "",
  sortOrder: count,
  status: "draft",
  title: "",
  values: {},
});

/**
 * The item's title: its own, or else what a field of the collection named
 * Title holds. A collection made with a Title field of its own had two, and
 * an item with only that one filled in could never be added.
 */
const titleOf = (draft: NewItem, collection: CmsCollection): string => {
  if (draft.title.trim()) {
    return draft.title.trim();
  }
  const field = collection.fields.find(
    (f) => f.type === "text" && f.name.trim().toLowerCase() === "title"
  );
  const value = field ? draft.values[field.id] : null;
  return typeof value === "string" ? value.trim() : "";
};

/** What the bar says: saving now, saved, or not yet (no title). */
const saveState = (saving: boolean, saved: boolean, dirty: boolean) => {
  if (saving) {
    return "Saving…";
  }
  return saved && !dirty ? "Saved" : "Not saved yet";
};

const same = (a: NewItem, b: NewItem) =>
  JSON.stringify(a) === JSON.stringify(b);

export function CmsItemForm({
  brandDoc,
  collection,
  item,
  items,
  onDelete,
  onDirty,
  onAddOption,
  onDuplicate,
  onRichText,
  onSave,
}: {
  /** The page's brand kit: its images first in the image picker. */
  brandDoc?: BrandKitDoc | null;
  collection: CmsCollection;
  item: CmsItem | null;
  items: readonly CmsItem[];
  onDelete?: () => void;
  /** Told whenever the item has (or no longer has) unsaved changes. */
  onDirty?: (dirty: boolean) => void;
  onDuplicate?: (draft: NewItem) => void;
  /** Makes a Text field of the collection Rich text. */
  onRichText?: (fieldId: string) => void;
  /** A Select field's new option, typed in the item: added to the field. */
  onAddOption?: (fieldId: string, option: string) => void;
  /** Saves the item; the saved item, with its id, or null. */
  onSave: (item: NewItem) => Promise<{ id: string } | null | undefined>;
}) {
  // What was last saved: changes are measured from it.
  const [start, setStart] = useState<NewItem>(
    () => item ?? blank(collection, items.length)
  );
  const [draft, setDraft] = useState<NewItem>(start);
  // The slug follows the title until it is typed into.
  const [slugTyped, setSlugTyped] = useState(Boolean(item?.slug));
  const [busy, setBusy] = useState(false);
  const dirty = !same(draft, start);
  const title = titleOf(draft, collection);
  const canSave = Boolean(title) && !busy;
  // Only changes that can't save themselves (no title yet) hold a switch.
  const stuck = dirty && !title;
  useEffect(() => {
    onDirty?.(stuck);
  }, [stuck, onDirty]);
  const save = async () => {
    if (!canSave) {
      return;
    }
    const sent = draft;
    setBusy(true);
    const saved = await onSave({
      ...sent,
      slug: sent.slug || slugify(title),
      title,
    });
    setBusy(false);
    if (saved) {
      // A new item has an id now: later saves change it, not add another.
      const kept = sent.id ? sent : { ...sent, id: saved.id };
      setStart(kept);
      setDraft((d) => (d.id ? d : { ...d, id: saved.id }));
    }
  };
  const saveRef = useRef(save);
  saveRef.current = save;
  // Saves a moment after the last change: each change starts the wait again.
  // biome-ignore lint/correctness/useExhaustiveDependencies: draft restarts the wait
  useEffect(() => {
    if (!(dirty && canSave)) {
      return;
    }
    const timer = window.setTimeout(() => void saveRef.current(), AUTOSAVE_MS);
    return () => window.clearTimeout(timer);
  }, [draft, dirty, canSave]);
  // Closed (another item opened) with a change not yet saved: save it.
  // Deleted, nothing is saved on the way out, or it would come back.
  const leaving = useRef({ deleted: false, pending: false });
  leaving.current.pending = dirty && canSave;
  useEffect(
    () => () => {
      const { deleted, pending } = leaving.current;
      // biome-ignore lint/suspicious/noUnnecessaryConditions: set by Delete before this runs
      if (pending && !deleted) {
        void saveRef.current();
      }
    },
    []
  );
  const setValue = (field: CmsField, value: CmsValue) =>
    setDraft((d) => ({ ...d, values: { ...d.values, [field.id]: value } }));
  // ⌘S / Ctrl+S saves from anywhere in the form. A native listener, because
  // a form is not an interactive element and takes no React key handler.
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const form = formRef.current;
    if (!form) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveRef.current();
      }
    };
    form.addEventListener("keydown", onKeyDown);
    return () => form.removeEventListener("keydown", onKeyDown);
  }, []);
  const published = draft.status === "published";
  return (
    <form
      aria-label={item ? `Edit ${item.title}` : "New item"}
      className="cms-item"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      ref={formRef}
    >
      <div className="cms-item__bar">
        <span className="cms-item__status" data-status={draft.status}>
          {published ? "Published" : "Draft"}
        </span>
        <span aria-live="polite" className="cms-item__saved">
          {saveState(busy || (dirty && Boolean(title)), Boolean(item), dirty)}
        </span>
        <span className="cms-item__spacer" />
        {item && onDuplicate ? (
          <button
            aria-label="Duplicate item"
            className="cms-button cms-button--icon"
            onClick={() => onDuplicate(draft)}
            title="Duplicate"
            type="button"
          >
            <Copy aria-hidden size={15} />
          </button>
        ) : null}
        {onDelete ? (
          <button
            aria-label="Delete item"
            className="cms-button cms-button--icon"
            onClick={() => {
              leaving.current.deleted = true;
              onDelete();
            }}
            title="Delete"
            type="button"
          >
            <Trash2 aria-hidden size={15} />
          </button>
        ) : null}
        <label className="cms-item__switch">
          <input
            checked={published}
            onChange={(e) =>
              setDraft({
                ...draft,
                status: e.target.checked ? "published" : "draft",
              })
            }
            type="checkbox"
          />
          <span>Published</span>
        </label>
        {title ? null : (
          <span className="cms-item__needs" role="status">
            Give it a title to {item ? "save" : "add"} it
          </span>
        )}
      </div>
      <div className="cms-item__doc">
        <textarea
          aria-label="Title"
          className="cms-item__title"
          onChange={(e) => {
            const typed = e.target.value;
            setDraft((d) => ({
              ...d,
              slug: slugTyped ? d.slug : slugify(typed),
              title: typed,
            }));
          }}
          // One line of words that wraps: Enter saves rather than breaks.
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
            }
          }}
          placeholder="Untitled"
          rows={1}
          value={draft.title}
        />
        <label className="cms-item__slug">
          <span>/{collection.slug}/</span>
          <input
            aria-label="Slug"
            onChange={(e) => {
              setSlugTyped(true);
              setDraft({ ...draft, slug: e.target.value });
            }}
            placeholder="from-the-title"
            value={draft.slug}
          />
        </label>
        {collection.fields.length ? (
          <dl className="cms-item__fields">
            {collection.fields.map((field) => (
              <div
                className="cms-item__field"
                data-wide={field.type === "richText" || undefined}
                key={field.id}
              >
                <dt>
                  {field.name}
                  {field.type === "text" && onRichText ? (
                    <button
                      className="cms-item__make-rich"
                      onClick={() => onRichText(field.id)}
                      title="Give this field headings, bold, lists and links, in every item"
                      type="button"
                    >
                      Make rich text
                    </button>
                  ) : null}
                </dt>
                <dd>
                  <FieldInput
                    brandDoc={brandDoc}
                    field={field}
                    items={items}
                    onAddOption={
                      onAddOption
                        ? (option) => onAddOption(field.id, option)
                        : undefined
                    }
                    onChange={(value) => setValue(field, value)}
                    onStudio={(json) =>
                      setDraft((d) => ({
                        ...d,
                        values: {
                          ...d.values,
                          [imageStudioKey(field.id)]: json,
                        },
                      }))
                    }
                    studio={draft.values[imageStudioKey(field.id)]}
                    value={draft.values[field.id] ?? null}
                  />
                  {field.type === "link" ? (
                    <CmsLinkWords
                      fieldId={field.id}
                      fieldName={field.name}
                      onChange={(key, value) =>
                        setDraft((d) => ({
                          ...d,
                          values: { ...d.values, [key]: value || null },
                        }))
                      }
                      values={draft.values}
                    />
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="cms-hint">
            This collection has no fields yet. Add them in Settings.
          </p>
        )}
      </div>
    </form>
  );
}
