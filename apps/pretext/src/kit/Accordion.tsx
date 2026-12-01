import { Accordion as BaseAccordion } from "@base-ui/react/accordion";
import type { DragEventHandler, MouseEvent, ReactNode } from "react";
import "./Accordion.css";

export const ACCORDION_VARIANTS = ["primary"] as const;
export type AccordionVariant = (typeof ACCORDION_VARIANTS)[number];

export interface AccordionItem {
  details: ReactNode;
  disabled?: boolean;
  leadingIcon?: ReactNode;
  onDragStart?: DragEventHandler<HTMLButtonElement>;
  onDrop?: DragEventHandler<HTMLButtonElement>;
  /** Extra content beside the title, outside the trigger. */
  summary?: ReactNode;
  title: ReactNode;
  value: string;
}

export interface AccordionProps {
  className?: string;
  /** Values open on first render. */
  defaultValue?: string[];
  /** Replaces the chevron; pass null for none. */
  icon?: ReactNode;
  items: AccordionItem[];
  /** Allow more than one item open at a time. */
  multiple?: boolean;
  onValueChange?: (value: string[]) => void;
  /** Controlled open values. */
  value?: string[];
  variant?: AccordionVariant;
}

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [role='button'], [contenteditable='true']";

/** The trigger of the item nearest the click, when it landed in the card's
 *  padding rather than on an item. */
function nearestTrigger(root: HTMLElement, y: number) {
  let best: { distance: number; trigger: HTMLElement } | null = null;
  for (const item of root.querySelectorAll<HTMLElement>(".accordion__item")) {
    const summary = item.querySelector<HTMLElement>(".accordion__summary");
    const trigger = item.querySelector<HTMLElement>(".accordion__trigger");
    if (!(summary && trigger)) {
      continue;
    }
    const box = summary.getBoundingClientRect();
    // Below an open item's header is its panel: those clicks aren't for it.
    const below = item.hasAttribute("data-open") && y > box.bottom;
    const distance = Math.max(box.top - y, y - box.bottom, 0);
    if (!below && (best === null || distance < best.distance)) {
      best = { distance, trigger };
    }
  }
  return best?.trigger ?? null;
}

/**
 * The whole header opens an item, not just its title: the summary beside
 * the title and the card's padding around it pass their clicks to the
 * trigger. Buttons, links and fields inside the summary keep their own.
 */
function openFromHeader(event: MouseEvent<HTMLDivElement>) {
  const target = event.target as HTMLElement;
  if (target.closest(INTERACTIVE) || target.closest(".accordion__panel")) {
    return;
  }
  const item = target.closest<HTMLElement>(".accordion__item");
  const trigger = item
    ? item.querySelector<HTMLElement>(".accordion__trigger")
    : nearestTrigger(event.currentTarget, event.clientY);
  if (trigger && !trigger.hasAttribute("data-disabled")) {
    trigger.click();
    trigger.focus({ preventScroll: true });
  }
}

function Chevron() {
  return (
    <svg
      aria-hidden="true"
      className="accordion__icon"
      fill="none"
      height={16}
      viewBox="0 0 24 24"
      width={16}
    >
      <path d="m5 9 7 7 7-7" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

/** Accordion from the brand kit. Enter/Space toggles, arrow keys move. */
export function Accordion({
  className,
  defaultValue,
  icon = <Chevron />,
  items,
  multiple = false,
  onValueChange,
  value,
  variant = "primary",
}: AccordionProps) {
  const classes = [
    "accordion",
    variant === "primary" ? "" : `accordion--${variant}`,
  ];
  if (className) {
    classes.push(className);
  }
  return (
    <BaseAccordion.Root
      className={classes.filter(Boolean).join(" ")}
      defaultValue={defaultValue}
      multiple={multiple}
      onClick={openFromHeader}
      onValueChange={(next) => onValueChange?.(next.map(String))}
      value={value}
    >
      {items.map((item) => (
        <BaseAccordion.Item
          className="accordion__item"
          disabled={item.disabled}
          key={item.value}
          value={item.value}
        >
          <div className="accordion__summary">
            <BaseAccordion.Header className="accordion__header">
              <BaseAccordion.Trigger
                className="accordion__trigger"
                draggable={item.onDragStart ? true : undefined}
                onDragOver={
                  item.onDrop ? (event) => event.preventDefault() : undefined
                }
                onDragStart={item.onDragStart}
                onDrop={item.onDrop}
              >
                <span className="accordion__label">
                  {item.leadingIcon}
                  {item.title}
                </span>
                {icon ? (
                  <span className="accordion__indicator">{icon}</span>
                ) : null}
              </BaseAccordion.Trigger>
            </BaseAccordion.Header>
            {item.summary ? (
              <div className="accordion__extra">{item.summary}</div>
            ) : null}
          </div>
          <BaseAccordion.Panel className="accordion__panel">
            <div className="accordion__details">{item.details}</div>
          </BaseAccordion.Panel>
        </BaseAccordion.Item>
      ))}
    </BaseAccordion.Root>
  );
}
