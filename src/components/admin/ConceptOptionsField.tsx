import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import "./ConceptOptionsField.css";

/** The most options a select, tabs or menu holds (reviewConcept.ts). */
const MAX_OPTIONS = 8;

const NOUN: Partial<Record<ReviewConceptElement["kind"], string>> = {
  menu: "item",
  select: "option",
  tabs: "tab",
};

/**
 * One option's name. It keeps what is typed, spaces and commas included, and
 * saves it as the words go in; a new value from outside replaces it.
 */
function OptionRow({
  index,
  label,
  onChange,
  value,
}: {
  index: number;
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    setDraft((now) => (now.trim() === value.trim() ? now : value));
  }, [value]);
  return (
    <Input
      aria-label={`${label} ${index + 1}`}
      onChange={(event) => {
        setDraft(event.target.value);
        onChange(event.target.value);
      }}
      size="sm"
      value={draft}
    />
  );
}

/**
 * A select's options, a tab row's tabs or a menu's items: one row each, to
 * rename, move, remove, or add to, as a button group's buttons are.
 */
export function ConceptOptionsField({
  element,
  onChange,
}: {
  element: ReviewConceptElement;
  onChange: (options: string[]) => void;
}) {
  const options = element.options ?? [];
  const noun = NOUN[element.kind] ?? "option";
  const title = `${noun[0]?.toUpperCase()}${noun.slice(1)}`;
  const set = (index: number, value: string) =>
    onChange(options.map((o, i) => (i === index ? value : o)));
  const move = (from: number, to: number) => {
    const next = [...options];
    const [item] = next.splice(from, 1);
    if (item !== undefined) {
      next.splice(to, 0, item);
      onChange(next);
    }
  };
  return (
    <div className="concept-options">
      <span className="concept-options__title">{title}s</span>
      <ol className="concept-options__list">
        {options.map((option, index) => (
          <li
            className="concept-options__row"
            // biome-ignore lint/suspicious/noArrayIndexKey: rows are places in the list; their names change as they are typed
            key={index}
          >
            <OptionRow
              index={index}
              label={title}
              onChange={(value) => set(index, value)}
              value={option}
            />
            <Button
              aria-label={`Move ${title.toLowerCase()} ${index + 1} up`}
              disabled={index === 0}
              onClick={() => move(index, index - 1)}
              size="icon-xs"
              type="button"
              variant="ghost"
            >
              <ArrowUp aria-hidden />
            </Button>
            <Button
              aria-label={`Move ${title.toLowerCase()} ${index + 1} down`}
              disabled={index === options.length - 1}
              onClick={() => move(index, index + 1)}
              size="icon-xs"
              type="button"
              variant="ghost"
            >
              <ArrowDown aria-hidden />
            </Button>
            <Button
              aria-label={`Remove ${title.toLowerCase()} ${index + 1}`}
              onClick={() => onChange(options.filter((_, i) => i !== index))}
              size="icon-xs"
              type="button"
              variant="ghost"
            >
              <X aria-hidden />
            </Button>
          </li>
        ))}
      </ol>
      <Button
        disabled={options.length >= MAX_OPTIONS}
        onClick={() => onChange([...options, `${title} ${options.length + 1}`])}
        size="xs"
        type="button"
        variant="outline"
      >
        <Plus aria-hidden />
        Add {noun}
      </Button>
    </div>
  );
}
