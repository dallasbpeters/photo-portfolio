import Link from "next/link";
import type { ReactNode } from "react";
import { KitLogo } from "@/components/kit/KitLogo";
import "@/components/site/Site.css";
import { Button } from "@/components/kit/Button";

/** The public pages: the product, its features, and signing up. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site">
      <header className="site__bar">
        <Link
          aria-label="Unruly Authors, home"
          className="site__brand"
          href="/"
        >
          <KitLogo className="site__logo" />
        </Link>
        <nav aria-label="Site" className="site__nav">
          <Link className="site__link" href="/features">
            Features
          </Link>
          <Link className="site__link" href="/pricing">
            Pricing
          </Link>
          <Link className="site__link" href="/sign-in">
            Sign in
          </Link>
          <Button href="/sign-up" variant="primary">
            Make an account
          </Button>
        </nav>
      </header>
      {children}
      <footer className="site__foot">
        <KitLogo className="site__foot-logo" />
        <p className="site__foot-line">An Unruly Chain product.</p>
        <nav aria-label="More" className="site__foot-nav">
          <Link href="/features">Features</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/sign-up">Make an account</Link>
          <Link href="/sign-in">Sign in</Link>
          <a href="https://unrulychain.com" rel="noopener" target="_blank">
            Unruly Chain
          </a>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
      </footer>
    </div>
  );
}
