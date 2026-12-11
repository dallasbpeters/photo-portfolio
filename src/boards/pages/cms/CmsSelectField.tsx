import { useState } from "react";
import type { CmsField } from "../../../../config/cmsModel.js";

const NONE = "__none";

/** Options typed in one go: split at commas, trimmed, each once. */
export const splitOptions = (typed: string): string[] => [
  ...new Set(
    typed
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean)
  ),
];
const NEW = "__new";

/**
 * An item's Select field: one of the field's options, or a new one typed
 * right here (+ New option…), added to the field for every item and picked
 * for this one, as Notion and Framer add a choice where it is chosen. With
 * no options yet, it starts at the box to type the first.
 */
export function CmsSelectField({
  field,
  onAddOption,
  onChange,
  value,
}: {
  field: CmsField;
  /** Adds an option to the field itself (every item can then pick it). */
  onAddOption?: (option: string) => void;
  onChange: (value: string | null) => void;
  value: string;
}) {
  const options = field.options ?? [];
  const [adding, setAdding] = useState(false);
  const [typed, setTyped] = useState("");
  const add = () => {
    // "top, background" is two options, not one with a comma in it.
    const typedOptions = splitOptions(typed);
    for (const option of typedOptions.filter((o) => !options.includes(o))) {
      onAddOption?.(option);
    }
    const [first] = typedOptions;
    if (first) {
      onChange(first);
    }
    setTyped("");
    setAdding(false);
  };
  if ((adding || options.length === 0) && onAddOption) {
    return (
      <input
        aria-label={`New ${field.name} option`}
        className="cms-item__input"
        onBlur={add}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add();
          } else if (e.key === "Escape") {
            setTyped("");
            setAdding(false);
          }
        }}
        placeholder={
          options.length ? "A new option, then Enter" : "Type the first option"
        }
        value={typed}
      />
    );
  }
  return (
    <select
      aria-label={field.name}
      className="cms-item__input"
      onChange={(e) => {
        if (e.target.value === NEW) {
          setAdding(true);
        } else {
          onChange(e.target.value === NONE ? null : e.target.value);
        }
      }}
      value={value || NONE}
    >
      <option value={NONE}>None</option>
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
      {onAddOption ? <option value={NEW}>+ New option…</option> : null}
    </select>
  );
}
