"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/kit/Button";
import { authClient } from "@/lib/auth-client";

const NAV = [
  { href: "/wire", label: "The Wire", match: ["/wire"] },
  { href: "/desk", label: "The Desk", match: ["/desk", "/drafts"] },
  { href: "/published", label: "Published", match: ["/published"] },
  { href: "/voice", label: "My Voice", match: ["/voice"] },
];

/** Shown to admins only. The page checks again (requireAdmin). */
const ADMIN = [
  { href: "/review", label: "Review", match: ["/review"] },
  { href: "/admin", label: "People", match: ["/admin$"] },
  { href: "/admin/feed", label: "Feed", match: ["/admin/feed"] },
  {
    href: "/admin/integrations",
    label: "Integrations",
    match: ["/admin/integrations"],
  },
  { href: "/admin/billing", label: "Billing", match: ["/admin/billing"] },
];

/** The side nav, its current screen marked, and signing out. */
export function Nav({
  admin,
  logo,
  open,
}: {
  admin: boolean;
  /** The kit's logo, read live on the server (kit/KitLogo.tsx). */
  logo: ReactNode;
  open: number;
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
        {[...NAV, ...(admin ? ADMIN : [])].map((item) => (
          <li key={item.href}>
            <Button
              aria-current={on(item) ? "page" : undefined}
              className="nav__link"
              href={item.href}
              variant={on(item) ? "panel-nav-active" : "panel-nav"}
            >
              {item.label}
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
            router.replace("/sign-in");
            router.refresh();
          }}
          type="button"
          variant="primary"
        >
          Sign out
        </Button>
        <p className="nav__foot-hint">An Unruly Chain product</p>
      </div>
    </nav>
  );
}
