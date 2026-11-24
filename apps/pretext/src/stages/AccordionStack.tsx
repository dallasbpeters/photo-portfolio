import { Accordion, type AccordionItem } from "../kit/Accordion";
import "./AccordionStack.css";

/**
 * Each item as an accordion of its own, one under the other, so every
 * section reads as a separate card and opens on its own.
 */
export function AccordionStack({
  defaultOpen = [],
  items,
}: {
  /** The items open when the stack first shows. */
  defaultOpen?: string[];
  items: AccordionItem[];
}) {
  return (
    <div className="accordion-stack">
      {items.map((item) => (
        <Accordion
          defaultValue={defaultOpen.includes(item.value) ? [item.value] : []}
          items={[item]}
          key={item.value}
        />
      ))}
    </div>
  );
}
