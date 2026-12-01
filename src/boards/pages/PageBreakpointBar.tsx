import { Monitor, Smartphone, Tablet } from "lucide-react";
import type { Breakpoint } from "../../../config/pageRoute.js";
import type { usePageCanvas } from "./usePageCanvas";

const BREAKPOINTS: {
  icon: typeof Monitor;
  label: string;
  value: Breakpoint;
}[] = [
  { icon: Monitor, label: "Desktop", value: "desktop" },
  { icon: Tablet, label: "Tablet", value: "tablet" },
  { icon: Smartphone, label: "Phone", value: "phone" },
];

/**
 * Framer's breakpoint switcher: the same page laid out for desktop, tablet
 * and phone. Content is shared; a layer moved or hidden at a narrow width
 * changes that width only.
 */
export function PageBreakpointBar({
  editor,
}: {
  editor: ReturnType<typeof usePageCanvas>;
}) {
  const { breakpoint, layout, setBreakpoint } = editor;
  return (
    <>
      <nav aria-label="Breakpoints" className="page-builder__breakpoints">
        {BREAKPOINTS.map(({ icon: Icon, label, value }) => (
          <button
            aria-label={label}
            aria-pressed={breakpoint === value}
            className="page-builder__button"
            key={value}
            onClick={() => setBreakpoint(value)}
            title={label}
            type="button"
          >
            <Icon size={14} />
          </button>
        ))}
      </nav>
      <span className="page-builder__readout">
        {layout.width} × {layout.height}
      </span>
    </>
  );
}
