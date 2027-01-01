import { Popover } from "@base-ui/react/popover";
import { Check, ChevronDown } from "lucide-react";
import { createContext, type ReactNode, useContext, useState } from "react";

/**
 * A setting on the prompt bar: a chip that says what it is set to, and opens
 * to change it. The bar stays one line however many settings there are, and
 * none of them has to be read to make a cover.
 */

/**
 * The class a popup takes to keep the maker's colors, since it is drawn at
 * the end of the page rather than inside it. Set where the maker's ground is
 * not the machine's own (the admin is dark whatever the machine prefers).
 */
export const CoverGround = createContext("");

export function BarChip({
  children,
  icon,
  name,
  title = name,
  value,
}: {
  /** What it opens. A list of choices closes it with `close` once picked. */
  children: (close: () => void) => ReactNode;
  icon?: ReactNode;
  /** What is being set, for a screen reader and the tooltip. */
  name: string;
  /** The popup's own heading. */
  title?: string;
  value: string;
}) {
  const [open, setOpen] = useState(false);
  const ground = useContext(CoverGround);
  return (
    <Popover.Root onOpenChange={setOpen} open={open}>
      <Popover.Trigger
        aria-label={name === value ? name : `${name}: ${value}`}
        className="cover-chip"
        title={name}
      >
        {icon}
        <span className="cover-chip__value">{value}</span>
        <ChevronDown aria-hidden size={12} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          align="start"
          className="cover-pop__positioner"
          collisionPadding={12}
          side="top"
          sideOffset={8}
        >
          <Popover.Popup className={`cover-pop ${ground}`}>
            <Popover.Title className="cover-pop__title">{title}</Popover.Title>
            {children(() => setOpen(false))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export interface Choice<T extends string> {
  /** At the row's end: a price, a format. */
  aside?: string;
  glyph?: ReactNode;
  label: string;
  note?: string;
  value: T;
}

/** One of a few, each with room for a line on what it is for. */
export function ChoiceList<T extends string>({
  choices,
  label,
  onPick,
  value,
}: {
  choices: readonly Choice<T>[];
  label: string;
  onPick: (value: T) => void;
  value: T;
}) {
  return (
    <ul aria-label={label} className="cover-choices">
      {choices.map((choice) => {
        const on = choice.value === value;
        return (
          <li key={choice.value}>
            <button
              aria-pressed={on}
              className="cover-choice"
              onClick={() => onPick(choice.value)}
              type="button"
            >
              {choice.glyph}
              <span className="cover-choice__words">
                <span>{choice.label}</span>
                {choice.note ? (
                  <span className="cover-choice__note">{choice.note}</span>
                ) : null}
              </span>
              {choice.aside ? (
                <span className="cover-choice__aside">{choice.aside}</span>
              ) : null}
              <span aria-hidden className="cover-choice__tick">
                {on ? <Check size={14} /> : null}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
