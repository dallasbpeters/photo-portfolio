import BookOpen01Icon from "@hugeicons-pro/core-stroke-sharp/BookOpen01Icon";
import CommandIcon from "@hugeicons-pro/core-stroke-sharp/CommandIcon";
import ComponentIcon from "@hugeicons-pro/core-stroke-sharp/ComponentIcon";
import FolderOpenIcon from "@hugeicons-pro/core-stroke-sharp/FolderOpenIcon";
import Logout01Icon from "@hugeicons-pro/core-stroke-sharp/Logout01Icon";
import { activateDevMode } from "@rolemodel/dev-overlay/activation";
import { BrandLogo } from "../EntryScreens";
import { Avatar } from "../kit/Avatar";
import { Badge } from "../kit/Badge";
import { Menu, type MenuItem } from "../kit/Menu";
import { Navbar, type NavbarLink } from "../kit/Navbar";
import { go, type Project } from "../navigation";
import { AppIcon, MenuLabel } from "./AppIcon";
import "./AppHeader.css";

export const USER_NAME = "Avery Reviewer";
const USER_INITIALS = "AR";
const AVATAR_SRC = "/brand/workspace-avatar.jpg";

function accountItems(onSignOut: () => void): MenuItem[] {
  const items: MenuItem[] = [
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
  ];
  if (import.meta.env.DEV) {
    items.push({
      id: "dev",
      label: <MenuLabel icon={CommandIcon}>Developer tools</MenuLabel>,
      onSelect: () => activateDevMode(),
    });
  }
  items.push({
    id: "sign-out",
    label: <MenuLabel icon={Logout01Icon}>Sign out</MenuLabel>,
    onSelect: onSignOut,
  });
  return items;
}

/**
 * The dark bar across the top. Left to right: the logo, "Your Projects"
 * beside it, then on the far right the "User Manual" button and one account
 * control (the user's name with their avatar to its right) that opens the
 * account menu. The component kit lives in that menu, not in the bar.
 */
export function AppHeader({
  area,
  onSignOut,
  project,
  signedIn,
}: {
  area: string;
  onSignOut: () => void;
  /** The open project, named beside the logo with its manuscript type. */
  project?: Project;
  signedIn: boolean;
}) {
  const links: NavbarLink[] = signedIn
    ? [
        {
          current: area === "dashboard",
          href: "#/dashboard",
          label: "Your Projects",
        },
      ]
    : [{ href: "#/login", label: "Sign in" }];

  return (
    <header className="app-header">
      <Navbar
        actions={
          signedIn ? (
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
                aria-label={`Account menu for ${USER_NAME}`}
                className="app-header__account"
                items={accountItems(onSignOut)}
              >
                <span className="app-header__user">{USER_NAME}</span>
                <Avatar
                  alt={USER_NAME}
                  className="app-header__avatar"
                  initials={USER_INITIALS}
                  src={AVATAR_SRC}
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
        brandHref={signedIn ? "#/dashboard" : "#/login"}
        links={links}
      />
    </header>
  );
}
