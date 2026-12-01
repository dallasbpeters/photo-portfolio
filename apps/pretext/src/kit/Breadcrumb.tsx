import ArrowLeft01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowLeft01Icon";
import ArrowRight01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowRight01Icon";
import { AppIcon } from "../shell/AppIcon";
import "./Breadcrumb.css";

export interface BreadcrumbItem {
  /** Where the link goes; the last item is the current page and has none. */
  href?: string;
  label: string;
  /** Runs on a click before the link is followed (to close a sub-view). */
  onSelect?: () => void;
}

/**
 * Breadcrumbs: the path from the project root to this page, each link named
 * for where it goes. The last item is the current page (aria-current), not a
 * link. Narrow, the row shrinks to its parent: "‹ Full Text Review".
 */
export function Breadcrumb({
  className,
  items,
}: {
  className?: string;
  items: BreadcrumbItem[];
}) {
  const parent = items.at(-2);
  return (
    <nav
      aria-label="Breadcrumb"
      className={["breadcrumb", className].filter(Boolean).join(" ")}
    >
      <ol className="breadcrumb__items">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li
              className="breadcrumb__item"
              key={`${item.label}|${item.href ?? ""}`}
            >
              {i > 0 ? (
                <span aria-hidden="true" className="breadcrumb__separator">
                  <AppIcon icon={ArrowRight01Icon} size={14} />
                </span>
              ) : null}
              {last || !item.href ? (
                <span
                  aria-current={last ? "page" : undefined}
                  className="breadcrumb__current"
                >
                  {item.label}
                </span>
              ) : (
                <a
                  className="breadcrumb__link"
                  href={item.href}
                  onClick={item.onSelect}
                >
                  {item.label}
                </a>
              )}
            </li>
          );
        })}
      </ol>
      {parent?.href ? (
        <a
          className="breadcrumb__parent"
          href={parent.href}
          onClick={parent.onSelect}
        >
          <AppIcon icon={ArrowLeft01Icon} size={14} />
          {parent.label}
        </a>
      ) : null}
    </nav>
  );
}
