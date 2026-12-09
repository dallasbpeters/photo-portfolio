"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import posthog from "posthog-js";
import type { ReactNode } from "react";
import { Button } from "@/components/kit/Button";
import { NavIcon, type NavIconName } from "@/components/kit/NavIcon";
import { authClient } from "@/lib/auth-client";

interface NavItem {
  href: string;
  icon: NavIconName;
  label: string;
  match: string[];
}

const NAV: NavItem[] = [
  { href: "/wire", icon: "wire", label: "The Wire", match: ["/wire"] },
  {
    href: "/desk",
    icon: "desk",
    label: "The Desk",
    match: ["/desk", "/drafts"],
  },
  {
    href: "/calendar",
    icon: "calendar",
    label: "Calendar",
    match: ["/calendar"],
  },
  {
    href: "/published",
    icon: "published",
    label: "Published",
    match: ["/published"],
  },
  { href: "/voice", icon: "voice", label: "My Voice", match: ["/voice"] },
  {
    href: "/integrations",
    icon: "integrations",
    label: "Integrations",
    match: ["/integrations"],
  },
];

/**
 * Shown to someone signed in without a team: only an admin reaches the app
 * without one (anyone else is sent to /start first).
 */
const NO_TEAM: NavItem[] = [
  { href: "/start", icon: "people", label: "Start a team", match: ["/start"] },
];

/** Shown to a team's owner only. The page checks again (requireOwner). */
const OWNER: NavItem[] = [
  { href: "/team", icon: "people", label: "Team", match: ["/team$"] },
  { href: "/team/feed", icon: "feed", label: "Feed", match: ["/team/feed"] },
];

/** Shown to admins only. The page checks again (requireAdmin). */
const ADMIN: NavItem[] = [
  { href: "/review", icon: "review", label: "Review", match: ["/review"] },
  { href: "/admin", icon: "people", label: "People", match: ["/admin$"] },
  {
    href: "/admin/billing",
    icon: "billing",
    label: "Billing",
    match: ["/admin/billing"],
  },
];

/** The side nav, its current screen marked, and signing out. */
export function Nav({
  admin,
  logo,
  open,
  owner,
  teamless = false,
}: {
  admin: boolean;
  /** The kit's logo, read live on the server (kit/KitLogo.tsx). */
  logo: ReactNode;
  open: number;
  /** Owns their team: may manage its members and integrations. */
  owner: boolean;
  /** Has no team yet (an admin): offered a way to start one. */
  teamless?: boolean;
}) {
  const path = usePathname();
  const router = useRouter();
  // A match ending in $ is the exact page; any other, the page and below.
  const on = (item: (typeof NAV)[number]) =>
    item.match.some((m) =>
      m.endsWith("$") ? path === m.slice(0, -1) : path.startsWith(m)
    );
  return (
    <nav aria-label="Main" className="nav">
      <Link
        aria-label="Unruly Authors, The Wire"
        className="nav__brand"
        href="/wire"
      >
        {logo}
      </Link>
      <ul className="nav__list">
        {[
          ...NAV,
          ...(teamless ? NO_TEAM : []),
          ...(owner ? OWNER : []),
          ...(admin ? ADMIN : []),
        ].map((item) => (
          <li key={item.href}>
            <Button
              aria-current={on(item) ? "page" : undefined}
              className="nav__link"
              href={item.href}
              variant={on(item) ? "panel-nav-active" : "panel-nav"}
            >
              <span className="nav__label">
                <NavIcon name={item.icon} />
                {item.label}
              </span>
              {item.href === "/desk" && open > 0 ? (
                <span className="nav__count">{open}</span>
              ) : null}
            </Button>
          </li>
        ))}
      </ul>
      <div className="nav__foot">
        <Button
          onClick={async () => {
            await authClient.signOut();
            posthog.reset();
            router.replace("/sign-in");
            router.refresh();
          }}
          type="button"
          variant="primary"
        >
          <span className="nav__label">
            <NavIcon name="signOut" />
            Sign out
          </span>
        </Button>
        <p className="nav__foot-hint">An Unruly Chain product</p>
      </div>
    </nav>
  );
}
