import { HugeiconsIcon } from "@hugeicons/react";
import Moon02Icon from "@hugeicons-pro/core-stroke-standard/Moon02Icon";
import Sun02Icon from "@hugeicons-pro/core-stroke-standard/Sun02Icon";
import { useEffect, useState } from "react";
import {
  ADMIN_THEME_KEY,
  type AdminTone,
  applyAdminTone,
  storedAdminTone,
  toneOf,
} from "../../theme/adminTheme";
import { useSiteSettings } from "../../theme/SiteSettingsProvider";
import { Button } from "../ui/button";
import "../../styles/adminTheme.css";

const LABEL: Record<AdminTone, string> = { dark: "Dark", light: "Light" };

/**
 * Light or dark, for the admin and the client area. It says where you are;
 * pressing it goes to the other. Until it is pressed these pages keep the
 * site's own theme, as they always have.
 */
export function AdminThemeToggle() {
  const { settings } = useSiteSettings();
  const site = toneOf(settings.theme.background);
  const [choice, setChoice] = useState(storedAdminTone);
  const tone = choice ?? site;
  const next: AdminTone = tone === "dark" ? "light" : "dark";

  useEffect(() => {
    // The site's own tone needs nothing drawn over it.
    applyAdminTone(tone === site ? null : tone);
    // The components' own colors (menus, tabs, inputs) follow `.dark`. The
    // board's switch sets it from the computer's light or dark, and on a
    // dark site seen from a light Mac that drew light tabs on a dark page.
    document.documentElement.classList.toggle("dark", tone === "dark");
    return () => applyAdminTone(null);
  }, [tone, site]);

  return (
    <Button
      aria-label={`Theme: ${LABEL[tone]}. Switch to ${LABEL[next]}.`}
      onClick={() => {
        localStorage.setItem(ADMIN_THEME_KEY, next);
        setChoice(next);
      }}
      type="button"
      variant="ghost"
    >
      <HugeiconsIcon
        aria-hidden
        icon={tone === "dark" ? Moon02Icon : Sun02Icon}
        size={16}
      />
      {LABEL[tone]}
    </Button>
  );
}
