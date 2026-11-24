import { Accordion, type AccordionItem } from "../kit/Accordion";
import "./AccordionStack.css";

/**
 * Each item as an accordion of its own, one under the other, so every
 * section reads as a separate card and opens on its own.
 */
export function AccordionStack({ items }: { items: AccordionItem[] }) {
  return (
    <div className="accordion-stack">
      {items.map((item) => (
        <Accordion items={[item]} key={item.value} />
      ))}
    </div>
  );
}
