import type { ReactNode } from "react";
import "./Navbar.css";

export const NAVBAR_VARIANTS = ["primary"] as const;
export type NavbarVariant = (typeof NAVBAR_VARIANTS)[number];

export interface NavbarLink {
  current?: boolean;
  /** Renders an <a> when set, otherwise a button calling onClick. */
  href?: string;
  label: string;
  onClick?: () => void;
}

export interface NavbarProps {
  /** Extra controls placed before the user name. */
  actions?: ReactNode;
  /** Shown right after the logo, outside its link: the open project, say. */
  afterBrand?: ReactNode;
  "aria-label"?: string;
  avatarSrc?: string;
  brand?: ReactNode;
  brandHref?: string;
  className?: string;
  links?: NavbarLink[];
  logoAlt?: string;
  /** Logo image; when omitted `brand` is rendered instead. */
  logoSrc?: string;
  manualLabel?: string;
  /** Shows the "User Manual" button when set. */
  onManualClick?: () => void;
  onUserClick?: () => void;
  userName?: string;
  variant?: NavbarVariant;
}

const DEFAULT_LOGO =
  "https://ftxhendy6jwk0sx5.public.blob.vercel-storage.com/boards/frames/frame%402x-mmECy0IRj88qDqW9Cu1HbYW189oci2.png";

function BookIcon() {
  return (
    <svg
      aria-hidden="true"
      className="navbar__button-icon"
      fill="none"
      viewBox="0 0 24 24"
    >
      <path
        d="M15.5 7H8.5M12.499 11H8.49902"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M20 22H6C4.89543 22 4 21.1046 4 20M4 20C4 18.8954 4.89543 18 6 18H20V2H6C4.89543 2 4 2.89543 4 4V20Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M19.5 18C19.5 18 18.5 18.7628 18.5 20C18.5 21.2372 19.5 22 19.5 22"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

const WHITESPACE = /\s+/;

const initialsOf = (name: string) =>
  name
    .split(WHITESPACE)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

function NavLink({ link }: { link: NavbarLink }) {
  const current = link.current ? "page" : undefined;
  if (link.href) {
    return (
      <a
        aria-current={current}
        className="navbar__link"
        href={link.href}
        onClick={link.onClick}
      >
        {link.label}
      </a>
    );
  }
  return (
    <button
      aria-current={current}
      className="navbar__link"
      onClick={link.onClick}
      type="button"
    >
      {link.label}
    </button>
  );
}

/** Top navigation bar from the brand kit: logo, centred links, user controls. */
export function Navbar({
  actions,
  afterBrand,
  "aria-label": ariaLabel = "Main",
  avatarSrc,
  brand,
  brandHref,
  className,
  links = [],
  logoAlt = "Pretext",
  logoSrc = DEFAULT_LOGO,
  manualLabel = "User Manual",
  onManualClick,
  onUserClick,
  userName,
  variant = "primary",
}: NavbarProps) {
  const classes = ["navbar", variant === "primary" ? "" : `navbar--${variant}`];
  if (className) {
    classes.push(className);
  }
  const brandContent = brand ?? (
    <img
      alt={logoAlt}
      className="navbar__logo"
      height={39}
      src={logoSrc}
      width={120}
    />
  );
  return (
    <nav aria-label={ariaLabel} className={classes.filter(Boolean).join(" ")}>
      <div className="navbar__slots">
        {brandHref ? (
          <a className="navbar__brand" href={brandHref}>
            {brandContent}
          </a>
        ) : (
          <div className="navbar__brand">{brandContent}</div>
        )}
        {afterBrand ? (
          <div className="navbar__after-brand">{afterBrand}</div>
        ) : null}
        <ul className="navbar__links">
          {links.map((link) => (
            <li key={link.label}>
              <NavLink link={link} />
            </li>
          ))}
        </ul>
        <div className="navbar__actions">
          {actions}
          {onManualClick ? (
            <button
              className="navbar__button"
              onClick={onManualClick}
              type="button"
            >
              <BookIcon />
              <span>{manualLabel}</span>
            </button>
          ) : null}
          {userName ? (
            <button
              className="navbar__link"
              onClick={onUserClick}
              type="button"
            >
              {userName}
            </button>
          ) : null}
          {userName || avatarSrc ? (
            <span className="navbar__avatar">
              {avatarSrc ? (
                <img
                  alt={userName ?? ""}
                  className="navbar__avatar-image"
                  height={40}
                  src={avatarSrc}
                  width={40}
                />
              ) : (
                <span aria-hidden="true">{initialsOf(userName ?? "")}</span>
              )}
            </span>
          ) : null}
        </div>
      </div>
    </nav>
  );
}
