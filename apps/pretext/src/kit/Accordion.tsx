import { Accordion as BaseAccordion } from "@base-ui/react/accordion";
import type { DragEventHandler, ReactNode } from "react";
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
