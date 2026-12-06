import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { NavLink } from "react-router-dom";
import { parsePageIcon } from "../../config/pageIcon.js";
import { authStorage, type PageSummary } from "../services/portfolioService";
import { iconFrom, useIconMap } from "./useIconMap";
import "./SiteNav.css";

interface SiteNavProps {
  pages: PageSummary[];
  /** Renders links muted over photography, or solid on a plain background. */
}

/**
 * Page links, sitting directly beneath the site wordmark.
 *
 * Renders nothing when there are no published pages, so a site that never adds
 * one looks exactly as it did before the CMS existed. A signed-in owner also
 * gets a link back to the admin, last in the row; visitors never see it.
 */
export function SiteNav({ pages }: SiteNavProps) {
  // The icons arrive in their own chunk; until then each link holds a slot of
  // the icon's size so the row does not shift when they land.
  // A page's icon is its saved drawing (any icon in the pack) or, from before
  // the whole pack was offered, a name in the curated set (config/pageIcon.ts).
  const parsed = pages.map((page) => parsePageIcon(page.icon));
  const icons = useIconMap(parsed.some((icon) => icon && !icon.svg));
  const signedIn = authStorage.getUser() !== null;

  if (pages.length === 0 && !signedIn) {
    return null;
  }

  return (
    <nav aria-label="Pages" className="site-nav">
      {pages.map((page, i) => {
        const icon = parsed[i];
        const Icon =
          (icon?.svg as IconSvgElement | null | undefined) ??
          iconFrom(icons, icon?.name);
        return (
          <NavLink
            // The border stays on the box at all times and only changes
            // color, so the row does not jump by two pixels as you move
            // between pages — dropping the border entirely would reflow it.
            className={({ isActive }) =>
              `site-nav__link ${isActive ? "site-nav__link--current" : ""}`
            }
            key={page.id}
            to={`/${page.slug}`}
          >
            {Icon ? <HugeiconsIcon icon={Icon} size={20} /> : null}
            {!Icon && icon && !icons ? (
              <span aria-hidden className="site-nav__icon-slot" />
            ) : null}
            <span className="site-nav__label">
              {page.title}
              <span className="site-nav__rule" />
            </span>
          </NavLink>
        );
      })}
      {signedIn ? (
        <NavLink className="site-nav__link" to="/admin">
          <span className="site-nav__label">
            Admin
            <span className="site-nav__rule" />
          </span>
        </NavLink>
      ) : null}
    </nav>
  );
}
