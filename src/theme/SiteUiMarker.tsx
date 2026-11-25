import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import "./siteKit.css";

/**
 * Marks the page as the public site (`data-site-ui` on the root) everywhere
 * but the admin, so the brand kit's components (src/theme/siteKit.css) dress
 * the site and leave the admin and the board editor in their own look.
 */
export function SiteUiMarker() {
  const { pathname } = useLocation();
  const isSite = !pathname.startsWith("/admin");
  useEffect(() => {
    document.documentElement.toggleAttribute("data-site-ui", isSite);
  }, [isSite]);
  return null;
}
