import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "@/lib/nextRouterCompat";
import { useCurrentEntry } from "../../app/spa-pages/DocShell";
import { SectionComment } from "./GuideComments";
import "./GuideShell.css";
import { Rise, RiseTitle } from "./RiseText";

/**
 * The brand guide's own frame: one long page in parts, read like a brand
 * hub rather than a review. A bar across the top holds the brand's mark and
 * the page's actions; a rail of ticks down the left marks every section and
 * names the one being read; an index at the head of the page opens each part
 * to its sections. The review pages keep DocShell; only the guide reads this
 * way.
 */

export interface GuideSection {
  id: string;
  label: string;
}

export interface GuidePart {
  id: string;
  label: string;
  sections: GuideSection[];
}

/** The bar across the top: a way back, the mark, the actions at the right. */
export function GuideBar({
  actions,
  back = { label: "Brand kits", to: "/admin/brand-kits" },
  logo,
  name,
}: {
  actions: ReactNode;
  /** The link back; null on a public guide, which has nowhere to go back to. */
  back?: { label: string; to: string } | null;
  logo?: string;
  name: string;
}) {
  return (
    <header className="guide-bar">
      {back ? (
        <Link aria-label={back.label} className="guide-bar__back" to={back.to}>
          <ArrowLeft aria-hidden size={16} />
        </Link>
      ) : null}
      <a className="guide-bar__mark" href="#top">
        {logo ? (
          <img
            alt={name}
            className="guide-bar__logo"
            height={24}
            src={logo}
            style={{ width: "auto" }}
            width={24}
          />
        ) : (
          <span className="guide-bar__name">{name}</span>
        )}
      </a>
      <div className="guide-bar__actions">{actions}</div>
    </header>
  );
}

/** One tick per section; the one being read is long and named. */
export function GuideRail({ parts }: { parts: GuidePart[] }) {
  const sections = parts.flatMap((p) => p.sections);
  // The page's head is watched too, so back at the top no tick stays lit.
  const current = useCurrentEntry(["top", ...sections.map((s) => s.id)]);
  return (
    <nav aria-label="Sections" className="guide-rail">
      {parts.map((part) => (
        <ol className="guide-rail__part" key={part.id}>
          {part.sections.map((s) => (
            <li key={s.id}>
              <a
                aria-current={current === s.id ? "location" : undefined}
                className="guide-rail__tick"
                href={`#${s.id}`}
                title={s.label}
              >
                <span className="guide-rail__label">{s.label}</span>
              </a>
            </li>
          ))}
        </ol>
      ))}
    </nav>
  );
}

/** The page's contents: every part open to its sections, closable. */
export function GuideIndex({ parts }: { parts: GuidePart[] }) {
  return (
    <nav aria-label="Contents" className="guide-index">
      {parts.map((part) => (
        <details className="guide-index__part" key={part.id} open>
          <summary className="guide-index__summary">{part.label}</summary>
          <ul className="guide-index__list">
            {part.sections.map((s) => (
              <li key={s.id}>
                <a className="guide-index__link" href={`#${s.id}`}>
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </nav>
  );
}

/** The rule and name that open a part. */
export function GuidePartHead({
  count,
  index,
  part,
}: {
  count: number;
  index: number;
  part: GuidePart;
}) {
  return (
    <div className="guide-part" id={part.id}>
      <p className="guide-part__kicker">
        Part {index + 1} of {count}
      </p>
      <RiseTitle className="guide-part__title" text={part.label} />
    </div>
  );
}

/**
 * A section: a large title, a short intro to its right, then its blocks. A
 * quiet Comment button sits at the head's right edge (GuideComments.tsx).
 */
export function GuideSectionHead({
  intro,
  title,
}: {
  intro?: ReactNode;
  title: string;
}) {
  return (
    <div className="guide-sec__head">
      <RiseTitle className="guide-sec__title" text={title} />
      {intro ? <Rise className="guide-sec__intro">{intro}</Rise> : null}
      <SectionComment section={title} />
    </div>
  );
}
