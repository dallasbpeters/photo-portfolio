import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import "./siteKit.css";

/** Pages with a look and a light and dark switch of their own. */
const OWN_LOOK = ["/admin", "/shared"];

/**
 * Whether a path is the public site. The admin and the client area (/shared)
 * are not: the site's dark buttons on the client area's light page were
 * unreadable, and its switch could not change them.
 */
export const isSitePath = (pathname: string): boolean =>
  !OWN_LOOK.some((own) => pathname === own || pathname.startsWith(`${own}/`));

/**
 * Marks the page as the public site (`data-site-ui` on the root) everywhere
 * but the admin and the client area, so the brand kit's components
 * (src/theme/siteKit.css) dress the site and leave those and the board editor
 * in their own look.
 */
export function SiteUiMarker() {
  const { pathname } = useLocation();
  const isSite = isSitePath(pathname);
  useEffect(() => {
    document.documentElement.toggleAttribute("data-site-ui", isSite);
  }, [isSite]);
  return null;
}
