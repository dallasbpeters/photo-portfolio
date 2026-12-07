import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

/**
 * The kit's cards, the ones every card in the app is: the brand kit's
 * exported card markup (slots, their spacing and layouts), styled by its
 * card-* classes from /api/brand-kit. The kit exports each card as a fixed
 * sample; here its parts are filled in — the label, the text, the actions
 * and the byline — so the app uses the kit's card rather than a copy of it.
 *
 * - "plain" (the default): the kit's Card — a box with an optional title,
 *   holding anything, a form included. The Unruly Authors kit has no Card
 *   style yet, so it is unstyled until one is added in the kit editor.
 * - "article-title": the Article Title card (the pattern of the day).
 * - "page-article": the Page Article card (a story).
 */

export type CardVariant = "plain" | "article-title" | "page-article";

export interface CardAction {
  /** Outside the app: opens in a new tab. */
  external?: boolean;
  href: string;
  label: string;
}

const SLOT: CSSProperties = { gap: 8, padding: "0px 0px 0px 0px" };

/** Each card's header items, laid out as the kit lays them out. */
const HEADER_ITEMS: Record<
  Exclude<CardVariant, "plain">,
  { layout: string; style: CSSProperties }
> = {
  "article-title": {
    layout: "grid",
    style: { gap: "8px", gridTemplateColumns: "repeat(1, minmax(0, 1fr))" },
  },
  "page-article": {
    layout: "column",
    style: { alignItems: "flex-start", gap: "8px" },
  },
};

/** The kit's slot for the byline: after the card's own buttons. */
const BYLINE_SLOT: Record<Exclude<CardVariant, "plain">, number> = {
  "article-title": 2,
  "page-article": 4,
};

const FOOTER_WRAP: Record<
  Exclude<CardVariant, "plain">,
  CSSProperties["flexWrap"]
> = {
  "article-title": "wrap",
  "page-article": "nowrap",
};

export function Card({
  actions = [],
  byline,
  children,
  className,
  headingLevel = 3,
  label,
  style,
  title,
  titleClassName,
  variant = "plain",
  ...rest
}: {
  actions?: CardAction[];
  byline?: ReactNode;
  /** The card's text. */
  children?: ReactNode;
  className?: string;
  /** The title's heading level, for the page's outline. */
  headingLevel?: 2 | 3;
  /** The small label in the header: a trust stamp, "Pattern of the day". */
  label?: ReactNode;
  style?: CSSProperties;
  title?: ReactNode;
  /** An extra class on the title: the app's headline face. */
  titleClassName?: string;
  variant?: CardVariant;
  "aria-label"?: string;
  "data-picture"?: string;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  if (variant === "plain") {
    return (
      <article
        className={className ? `card ${className}` : "card"}
        style={style}
        {...rest}
      >
        <div className="card__slots">
          {title ? (
            <div
              className="card__slot"
              data-led
              data-slot="header"
              style={SLOT}
            >
              <div className="card__lead card__text">
                <Heading className="card__title">{title}</Heading>
              </div>
            </div>
          ) : null}
          <div className="card__slot" data-slot="body" style={SLOT}>
            <div
              className="card__items"
              data-fill
              data-layout="column"
              style={{ gap: "8px" }}
            >
              {children}
            </div>
          </div>
        </div>
      </article>
    );
  }
  const cls = `card-${variant}`;
  const header = HEADER_ITEMS[variant];
  const bylineSlot = BYLINE_SLOT[variant];
  const titleCls = titleClassName
    ? `${cls}__title ${titleClassName}`
    : `${cls}__title`;
  return (
    <article
      className={className ? `${cls} ${className}` : cls}
      style={style}
      {...rest}
    >
      <div className={`${cls}__slots`}>
        <div
          className={`${cls}__slot`}
          data-led
          data-slot="header"
          style={SLOT}
        >
          <div className={`${cls}__lead ${cls}__text`}>
            <Heading className={titleCls}>{title}</Heading>
          </div>
          {label ? (
            <div
              className={`${cls}__items`}
              data-layout={header.layout}
              style={header.style}
            >
              <span className={`${cls}__header-1`}>{label}</span>
            </div>
          ) : null}
        </div>
        {children ? (
          <div className={`${cls}__slot`} data-slot="body" style={SLOT}>
            <div
              className={`${cls}__items`}
              data-layout="column"
              style={{ gap: "8px" }}
            >
              <p className={`${cls}__lead ${cls}__body`}>{children}</p>
            </div>
          </div>
        ) : null}
        {actions.length || byline ? (
          <div className={`${cls}__slot`} data-slot="footer" style={SLOT}>
            <div
              className={`${cls}__items`}
              data-layout="row"
              style={{ flexWrap: FOOTER_WRAP[variant], gap: "8px" }}
            >
              {actions.map((action, i) =>
                action.external ? (
                  <a
                    className={`${cls}__footer-${i + 1}`}
                    href={action.href}
                    key={action.label}
                    rel="noopener"
                    target="_blank"
                  >
                    {action.label}
                  </a>
                ) : (
                  <Link
                    className={`${cls}__footer-${i + 1}`}
                    href={action.href}
                    key={action.label}
                  >
                    {action.label}
                  </Link>
                )
              )}
              {byline ? (
                <span className={`${cls}__footer-${bylineSlot}`}>{byline}</span>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </article>
  );
}
