import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useState } from "react";
import type { CmsField } from "../../../../config/cmsModel.js";
import { splitOptions } from "./CmsSelectField";

/**
 * A select field's options, one row each: renamed in place, moved, removed,
 * or added at the end. Renaming one also renames it on every item that
 * picked it (CmsCollectionSettings); removing one leaves those items blank.
 */
export function CmsSelectOptions({
  field,
  onChange,
  onRename,
}: {
  field: CmsField;
  onChange: (options: string[]) => void;
  onRename: (from: string, to: string) => void;
}) {
  const options = field.options ?? [];
  const [added, setAdded] = useState("");
  const move = (from: number, to: number) => {
    const next = [...options];
    const [option] = next.splice(from, 1);
    if (option !== undefined) {
      next.splice(to, 0, option);
      onChange(next);
    }
  };
  const add = () => {
    // "top, background" is two options, not one with a comma in it.
    const fresh = splitOptions(added).filter((o) => !options.includes(o));
    if (fresh.length) {
      onChange([...options, ...fresh]);
    }
    setAdded("");
  };
  return (
    <div className="cms-options">
      {options.length ? (
        <ol aria-label={`${field.name} options`} className="cms-options__list">
          {options.map((option, index) => (
            <li className="cms-options__row" key={option}>
              <input
                aria-label={`${field.name} option ${index + 1}`}
                className="cms-item__input"
                defaultValue={option}
                onBlur={(e) => {
                  const next = e.target.value.trim();
                  if (!next || options.includes(next)) {
                    e.target.value = option;
                  } else if (next !== option) {
                    onRename(option, next);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.currentTarget.blur();
                  }
                }}
              />
              <button
                aria-label={`Move ${option} up`}
                className="cms-button cms-button--icon"
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
                type="button"
              >
                <ArrowUp aria-hidden size={14} />
              </button>
              <button
                aria-label={`Move ${option} down`}
                className="cms-button cms-button--icon"
                disabled={index === options.length - 1}
                onClick={() => move(index, index + 1)}
                type="button"
              >
                <ArrowDown aria-hidden size={14} />
              </button>
              <button
                aria-label={`Remove option ${option}`}
                className="cms-button cms-button--icon"
                onClick={() => onChange(options.filter((o) => o !== option))}
                type="button"
              >
                <X aria-hidden size={14} />
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="cms-hint">No options yet. Add the first one.</p>
      )}
      <div className="cms-options__add">
        <input
          aria-label={`New ${field.name} option`}
          className="cms-item__input"
          onChange={(e) => setAdded(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="New option"
          value={added}
        />
        <button
          className="cms-button"
          disabled={!added.trim()}
          onClick={add}
          type="button"
        >
          <Plus aria-hidden size={14} /> Add option
        </button>
      </div>
    </div>
  );
}
