import { Trash2 } from "lucide-react";
import { useState } from "react";
import type { BrandKitDoc } from "../../../../config/brandKit.js";
import type {
  CmsCollection,
  CmsItem,
  CmsValue,
} from "../../../../config/cmsModel.js";
import { FieldInput } from "./CmsItemForm";
import type { SiteCmsValue } from "./SiteCms";

/**
 * Many items changed at once, in place of one item's editor while items are
 * checked in the list: publish them, make them drafts, set one field to
 * the same value on all of them, or delete them. Each item is saved in
 * turn, and the count shows how far it has got.
 */

/** One item with a field set, or emptied when the value is null. */
const withValue = (item: CmsItem, fieldId: string, value: CmsValue) => {
  const { [fieldId]: _old, ...rest } = item.values;
  return {
    ...item,
    values: value === null ? rest : { ...rest, [fieldId]: value },
  };
};

export function CmsBatchEdit({
  brandDoc,
  cms,
  collection,
  items,
  onDone,
}: {
  brandDoc?: BrandKitDoc | null;
  cms: SiteCmsValue;
  collection: CmsCollection;
  /** The checked items. */
  items: readonly CmsItem[];
  /** Clears the checks, once items are deleted or the edit is left. */
  onDone: () => void;
}) {
  const [fieldId, setFieldId] = useState(collection.fields[0]?.id ?? "");
  const [value, setValue] = useState<CmsValue>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const field = collection.fields.find((f) => f.id === fieldId);
  const count = items.length;
  const noun = count === 1 ? "item" : "items";
  const run = async (
    verb: string,
    step: (item: CmsItem) => Promise<unknown>
  ) => {
    let done = 0;
    for (const item of items) {
      setProgress(`${verb} ${done + 1} of ${count}…`);
      // biome-ignore lint/performance/noAwaitInLoops: one save at a time, so the count is true and the API is not flooded
      await step(item);
      done += 1;
    }
    setProgress(`${verb.replace("ing", "ed")} ${done} ${noun}.`);
  };
  const busy = progress?.endsWith("…") ?? false;
  return (
    <section aria-label="Edit checked items" className="cms-batch">
      <header className="cms-batch__head">
        <strong>
          {count} {noun} checked
        </strong>
        <button
          className="cms-button cms-button--quiet"
          disabled={busy}
          onClick={onDone}
          type="button"
        >
          Uncheck all
        </button>
      </header>
      <div className="cms-card">
        <h3 className="cms-card__title">Status</h3>
        <div className="cms-batch__row">
          <button
            className="cms-button cms-button--primary"
            disabled={busy}
            onClick={() =>
              void run("Publishing", (item) =>
                cms.saveItem({ ...item, status: "published" })
              )
            }
            type="button"
          >
            Publish {count}
          </button>
          <button
            className="cms-button"
            disabled={busy}
            onClick={() =>
              void run("Unpublishing", (item) =>
                cms.saveItem({ ...item, status: "draft" })
              )
            }
            type="button"
          >
            Make {count} drafts
          </button>
        </div>
      </div>
      {collection.fields.length ? (
        <div className="cms-card">
          <h3 className="cms-card__title">Set a field on all of them</h3>
          <label className="cms-settings__field">
            <span>Field</span>
            <select
              aria-label="Field to set"
              className="cms-item__input"
              onChange={(e) => {
                setFieldId(e.target.value);
                setValue(null);
              }}
              value={fieldId}
            >
              {collection.fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          {field ? (
            <div className="cms-settings__field">
              <span>New value</span>
              <FieldInput
                brandDoc={brandDoc}
                field={field}
                items={cms.content?.items ?? []}
                key={field.id}
                onChange={setValue}
                value={value}
              />
            </div>
          ) : null}
          <div className="cms-batch__row">
            <button
              className="cms-button cms-button--primary"
              disabled={busy || !field}
              onClick={() =>
                void run("Saving", (item) =>
                  cms.saveItem(withValue(item, fieldId, value))
                )
              }
              type="button"
            >
              {value === null ? "Empty" : "Set"} {field?.name} on {count} {noun}
            </button>
          </div>
        </div>
      ) : null}
      <div className="cms-card">
        <h3 className="cms-card__title">Delete</h3>
        {deleting ? (
          <div className="cms-settings__danger">
            <span>
              This deletes {count} {noun}. It can't be undone.
            </span>
            <button
              className="cms-button cms-button--danger"
              disabled={busy}
              onClick={async () => {
                await run("Deleting", (item) => cms.deleteItem(item.id));
                setDeleting(false);
                onDone();
              }}
              type="button"
            >
              Delete {count} {noun}
            </button>
            <button
              className="cms-button cms-button--quiet"
              onClick={() => setDeleting(false)}
              type="button"
            >
              Keep them
            </button>
          </div>
        ) : (
          <div className="cms-batch__row">
            <button
              className="cms-button"
              disabled={busy}
              onClick={() => setDeleting(true)}
              type="button"
            >
              <Trash2 aria-hidden size={14} /> Delete {count} {noun}…
            </button>
          </div>
        )}
      </div>
      {progress ? (
        <p aria-live="polite" className="cms-hint">
          {progress}
        </p>
      ) : null}
    </section>
  );
}
