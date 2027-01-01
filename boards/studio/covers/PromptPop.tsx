import { Popover } from "@base-ui/react/popover";
import { Check } from "lucide-react";
import { type ReactNode, useContext, useRef } from "react";
import { CoverSheet } from "./CoverSheet";
import { CoverGround, OnPhone } from "./coverContexts";
import { usePopOpen } from "./usePopOpen";

/**
 * A control by the prompt that says what it is set to, and opens to change
 * it: over the page where there is room, as a sheet on a phone.
 */
export function PromptPop({
  children,
  className,
  label,
  title,
  trigger,
  wide = false,
}: {
  /** What it opens, given a way to close it. */
  children: (close: () => void) => ReactNode;
  className: string;
  /** What it is and what it is set to, for a screen reader. */
  label: string;
  /** The heading of what it opens. */
  title: string;
  /** What shows on the control. */
  trigger: ReactNode;
  /** Two columns, where there is room. */
  wide?: boolean;
}) {
  const { onOpenChange, open, setOpen } = usePopOpen();
  const ground = useContext(CoverGround);
  const button = useRef<HTMLButtonElement>(null);
  const row = () => button.current?.parentElement ?? null;
  const close = () => setOpen(false);
  if (useContext(OnPhone)) {
    return (
      <>
        <button
          aria-haspopup="dialog"
          aria-label={label}
          className={className}
          onClick={() => setOpen(true)}
          type="button"
        >
          {trigger}
        </button>
        <CoverSheet onOpenChange={onOpenChange} open={open} title={title}>
          {children(close)}
        </CoverSheet>
      </>
    );
  }
  return (
    <Popover.Root onOpenChange={onOpenChange} open={open}>
      <Popover.Trigger aria-label={label} className={className} ref={button}>
        {trigger}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          align={wide ? "center" : "start"}
          // A wide one is centered on the prompt, whichever pill opened it.
          anchor={wide ? row : undefined}
          className="cover-pop__positioner"
          collisionPadding={12}
          side="bottom"
          sideOffset={8}
        >
          <Popover.Popup className={`cover-pop ${ground}`} data-wide={wide}>
            <Popover.Title className="cover-pop__title">{title}</Popover.Title>
            {children(close)}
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
