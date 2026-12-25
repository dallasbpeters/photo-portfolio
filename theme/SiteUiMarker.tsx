import { usePathname } from "next/navigation";
import { useEffect } from "react";
import "./siteKit.css";

/**
 * Whether a path is the public site. The admin is not, and nor is the client
 * area (/shared itself): the site's dark buttons on its light page were
 * unreadable, and its switch could not change them. A brand's guide under
 * /shared/brand is a page of the site, and stays dressed as one.
 */
export const isSitePath = (pathname: string): boolean =>
  !(pathname.startsWith("/admin") || pathname === "/shared");

/**
 * Marks the page as the public site (`data-site-ui` on the root) everywhere
 * but the admin and the client area, so the brand kit's components
 * (theme/siteKit.css) dress the site and leave those and the board editor
 * in their own look.
 */
export function SiteUiMarker() {
  // Only the path: reading the query too would stop every page from being
  // prerendered, as it sits above them all.
  const pathname = usePathname();
  const isSite = isSitePath(pathname);
  useEffect(() => {
    document.documentElement.toggleAttribute("data-site-ui", isSite);
  }, [isSite]);
  return null;
}
