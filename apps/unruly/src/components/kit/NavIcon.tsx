import { createElement } from "react";
import { NAV_ICONS, type NavIconName } from "./navIcons";

/** One nav icon, 20px, in the text's own colour. */
export function NavIcon({ name }: { name: NavIconName }) {
  return (
    <svg
      aria-hidden="true"
      className="nav__icon"
      fill="none"
      height="20"
      stroke="currentColor"
      viewBox="0 0 24 24"
      width="20"
    >
      {NAV_ICONS[name].map(([tag, attrs], i) =>
        createElement(tag, { ...attrs, key: i })
      )}
    </svg>
  );
}
