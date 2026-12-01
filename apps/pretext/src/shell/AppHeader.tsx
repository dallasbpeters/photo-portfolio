import BookOpen01Icon from "@hugeicons-pro/core-stroke-sharp/BookOpen01Icon";
import CommandIcon from "@hugeicons-pro/core-stroke-sharp/CommandIcon";
import ComponentIcon from "@hugeicons-pro/core-stroke-sharp/ComponentIcon";
import FolderOpenIcon from "@hugeicons-pro/core-stroke-sharp/FolderOpenIcon";
import Logout01Icon from "@hugeicons-pro/core-stroke-sharp/Logout01Icon";
import Moon02Icon from "@hugeicons-pro/core-stroke-sharp/Moon02Icon";
import Sun03Icon from "@hugeicons-pro/core-stroke-sharp/Sun03Icon";
import UserGroupIcon from "@hugeicons-pro/core-stroke-sharp/UserGroupIcon";
import UserSettings01Icon from "@hugeicons-pro/core-stroke-sharp/UserSettings01Icon";
import { activateDevMode } from "@rolemodel/dev-overlay/activation";
import { BrandLogo } from "../EntryScreens";
import { Avatar } from "../kit/Avatar";
import { Badge } from "../kit/Badge";
import { Menu, type MenuItem } from "../kit/Menu";
import { Navbar, type NavbarLink } from "../kit/Navbar";
import { go, type Project } from "../navigation";
import { AppIcon, MenuLabel } from "./AppIcon";
import { initialsOf } from "./profilePicture";
import { setTheme, type Theme, useTheme } from "./theme";
import "./AppHeader.css";

function accountItems(onSignOut: () => void, theme: Theme): MenuItem[] {
  return [
    {
      id: "account",
      label: <MenuLabel icon={UserSettings01Icon}>Account settings</MenuLabel>,
      onSelect: () => go("/account"),
    },
    {
      id: "team",
      label: <MenuLabel icon={UserGroupIcon}>Team &amp; roles</MenuLabel>,
      onSelect: () => go("/account/team"),
    },
    {
      id: "projects",
      label: <MenuLabel icon={FolderOpenIcon}>Your Projects</MenuLabel>,
      onSelect: () => go("/dashboard"),
    },
    {
      id: "manual",
      label: <MenuLabel icon={BookOpen01Icon}>User Manual</MenuLabel>,
      onSelect: () => go("/help"),
    },
    {
      id: "kit",
      label: <MenuLabel icon={ComponentIcon}>Component kit</MenuLabel>,
      onSelect: () => go("/kit"),
    },
    {
      id: "theme",
      label: (
        <MenuLabel icon={theme === "dark" ? Sun03Icon : Moon02Icon}>
          {theme === "dark" ? "Light mode" : "Dark mode"}
        </MenuLabel>
      ),
      onSelect: () => setTheme(theme === "dark" ? "light" : "dark"),
    },
    {
      id: "dev",
      label: <MenuLabel icon={CommandIcon}>Developer tools</MenuLabel>,
      onSelect: () => activateDevMode(),
    },
    {
      id: "sign-out",
      label: <MenuLabel icon={Logout01Icon}>Sign out</MenuLabel>,
      onSelect: onSignOut,
    },
  ];
}

/**
 * The dark bar across the top. Left to right: the logo (which links to the
 * projects), then on the far right the "User Manual" button and one account
 * control (the user's name with their avatar to its right) that opens the
 * account menu. The component kit lives in that menu, not in the bar.
 */
export function AppHeader({
  area,
  onSignOut,
  project,
  user,
}: {
  area: string;
  onSignOut: () => void;
  /** The open project, named beside the logo with its manuscript type. */
  project?: Project;
  user?: { name: string; image?: string | null };
}) {
  const theme = useTheme();
  // Signed in, the logo is the way back to the projects; no separate link.
  const links: NavbarLink[] = user
    ? []
    : [{ href: "#/login", label: "Sign in" }];

  return (
    <header className="app-header">
      <Navbar
        actions={
          user ? (
            <>
              {/* Rendered here rather than through Navbar's onManualClick so
                  it sits before the account control, not after it. */}
              <button
                aria-current={area === "help" ? "page" : undefined}
                className="navbar__button app-header__manual"
                onClick={() => go("/help")}
                type="button"
              >
                <AppIcon
                  className="navbar__button-icon"
                  icon={BookOpen01Icon}
                  size={17}
                />
                <span className="app-header__manual-label">User Manual</span>
              </button>
              <Menu
                aria-label={`Account menu for ${user.name}`}
                className="app-header__account"
                items={accountItems(onSignOut, theme)}
              >
                <span className="app-header__user">{user.name}</span>
                <Avatar
                  alt={user.name}
                  className="app-header__avatar"
                  initials={initialsOf(user.name)}
                  src={user.image || undefined}
                />
              </Menu>
            </>
          ) : null
        }
        afterBrand={
          project ? (
            <span className="app-header__project">
              <span className="app-header__project-name">{project.id}</span>
              <Badge
                className="app-header__project-type"
                icon={null}
                variant="info"
              >
                Journal Article
              </Badge>
            </span>
          ) : null
        }
        brand={<BrandLogo dark />}
        brandHref={user ? "#/dashboard" : "#/login"}
        links={links}
      />
    </header>
  );
}
