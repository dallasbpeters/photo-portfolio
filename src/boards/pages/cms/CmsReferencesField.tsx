import { X } from "lucide-react";
import {
  type CmsField,
  type CmsItem,
  type CmsValue,
  referencedIds,
} from "../../../../config/cmsModel.js";

const ADD = "";

/**
 * A multi-reference field: the items of another collection this item names,
 * in order, each with a way to take it out, and a menu to add another. A
 * list on the page can then show just these (CmsList from).
 */
export function CmsReferencesField({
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
  const chosen = referencedIds(value);
  const pool = items.filter((i) => i.collectionId === field.collectionId);
  const set = (ids: string[]) => onChange(ids.join(",") || null);
  return (
    <div className="cms-refs">
      {chosen.length ? (
        <ul aria-label={`${field.name} chosen`} className="cms-refs__list">
          {chosen.map((id) => (
            <li className="cms-refs__item" key={id}>
              <span>
                {pool.find((i) => i.id === id)?.title ?? "Missing item"}
              </span>
              <button
                aria-label={`Take out ${pool.find((i) => i.id === id)?.title ?? id}`}
                className="cms-button cms-button--icon"
                onClick={() => set(chosen.filter((one) => one !== id))}
                type="button"
              >
                <X aria-hidden size={13} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <select
        aria-label={`Add to ${field.name}`}
        className="cms-item__input"
        onChange={(e) => {
          if (e.target.value) {
            set([...chosen, e.target.value]);
          }
        }}
        value={ADD}
      >
        <option value={ADD}>
          {pool.length === chosen.length ? "All added" : "Add…"}
        </option>
        {pool
          .filter((i) => !chosen.includes(i.id))
          .map((i) => (
            <option key={i.id} value={i.id}>
              {i.title}
            </option>
          ))}
      </select>
    </div>
  );
}
