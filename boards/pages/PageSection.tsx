import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

/**
 * One titled group of the editor's side panels, folded with the native
 * details element so its open state needs no wiring: Position, Style, Link
 * and the rest each open and close on their own.
 */
export function PageSection({
  actions,
  children,
  open = true,
  title,
}: {
  actions?: ReactNode;
  children: ReactNode;
  open?: boolean;
  title: string;
}) {
  return (
    <details className="page-builder__section" open={open}>
      <summary>
        <ChevronRight
          aria-hidden
          className="page-builder__section-chevron"
          size={12}
        />
        <h2>{title}</h2>
        {actions ? (
          <span className="page-builder__section-actions">{actions}</span>
        ) : null}
      </summary>
      <div className="page-builder__section-body">{children}</div>
    </details>
  );
}
