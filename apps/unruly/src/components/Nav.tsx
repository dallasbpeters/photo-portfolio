"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

const NAV = [
  { href: "/wire", label: "The Wire", match: ["/wire"] },
  { href: "/desk", label: "The Desk", match: ["/desk", "/drafts"] },
  { href: "/published", label: "Published", match: ["/published"] },
  { href: "/voice", label: "My Voice", match: ["/voice"] },
];

/** The side nav, its current screen marked, and signing out. */
export function Nav({ open }: { open: number }) {
  const path = usePathname();
  const router = useRouter();
  return (
    <nav aria-label="Main" className="nav">
      <Link className="nav__brand" href="/wire">
        Unruly
        <br />
        <span>Authors</span>
      </Link>
      <ul className="nav__list">
        {NAV.map((item) => (
          <li key={item.href}>
            <Link
              aria-current={
                item.match.some((m) => path.startsWith(m)) ? "page" : undefined
              }
              className="nav__link"
              href={item.href}
            >
              {item.label}
              {item.href === "/desk" && open > 0 ? (
                <span className="nav__count">{open}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
      <div className="nav__foot">
        <button
          className="button button--quiet button--small"
          onClick={async () => {
            await authClient.signOut();
            router.replace("/sign-in");
            router.refresh();
          }}
          type="button"
        >
          Sign out
        </button>
        <p className="hint">An Unruly Chain product</p>
      </div>
    </nav>
  );
}
