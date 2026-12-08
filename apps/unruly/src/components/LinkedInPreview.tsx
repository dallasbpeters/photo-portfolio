"use client";
import { type ReactNode, useState } from "react";
import { FOLD } from "@/drafts/checks";
import "./LinkedInPreview.css";

/**
 * The post as it will look in someone's LinkedIn feed: the author's head,
 * the words cut where LinkedIn puts "…more", links and hashtags in
 * LinkedIn's blue, the card LinkedIn draws for a linked article, and the
 * bar under every post. A new post has no reactions yet, so it shows none.
 * LinkedIn's own look on purpose, in its own type and colours, not the
 * app's.
 */

export interface LinkedArticle {
  image: string | null;
  title: string;
  url: string | null;
}

const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** Where LinkedIn folds: at the third line break, or about FOLD letters. */
const foldAt = (text: string): number => {
  let breaks = 0;
  for (let i = 0; i < text.length && i < FOLD; i += 1) {
    if (text[i] === "\n") {
      breaks += 1;
      if (breaks === 3) {
        return i;
      }
    }
  }
  return text.length > FOLD ? FOLD : text.length;
};

const LINKY = /(https?:\/\/[^\s)]+|#[\w-]+)/g;
const WWW = /^www\./;

/** Links and hashtags in LinkedIn's blue; the rest as typed. */
const withLinks = (text: string): ReactNode[] =>
  text.split(LINKY).map((part, i) =>
    part.startsWith("#") || part.startsWith("http") ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: pieces of one string, in order
      <span className="li__link" key={i}>
        {part}
      </span>
    ) : (
      part
    )
  );

const hostOf = (url: string | null) => {
  if (!url) {
    return null;
  }
  try {
    return new URL(url).hostname.replace(WWW, "");
  } catch {
    return null;
  }
};

/** LinkedIn's line icons, drawn here: no images, no LinkedIn files. */
const Icon = ({ d, label }: { d: string; label?: string }) => (
  <svg
    aria-hidden={label ? undefined : true}
    aria-label={label}
    className="li__icon"
    fill="none"
    role={label ? "img" : undefined}
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="1.6"
    viewBox="0 0 24 24"
  >
    <path d={d} />
  </svg>
);

const ICONS = {
  close: "M6 6l12 12M18 6L6 18",
  comment: "M4 5h16v11H9l-5 4z",
  globe:
    "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.5 2.6 3.5 5.6 3.5 9s-1 6.4-3.5 9c-2.5-2.6-3.5-5.6-3.5-9s1-6.4 3.5-9z",
  like: "M7 11v9H4v-9zM7 11l4-7c1.4 0 2.2 1 2 2.4L12.5 10H19a2 2 0 012 2.3l-1.2 6A2 2 0 0117.8 20H7",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  repost: "M7 7h10l-3-3M17 17H7l3 3M17 7v4M7 17v-4",
  send: "M21 3L10 14M21 3l-7 18-4-7-7-4z",
};

export function LinkedInPreview({
  article,
  name,
  placeholder,
  role,
  text,
}: {
  /** The story the post links, drawn as LinkedIn's link card. */
  article?: LinkedArticle | null;
  name: string;
  /** Shown, quieter, while there is no text yet. */
  placeholder?: string;
  role: string;
  text: string;
}) {
  const [open, setOpen] = useState(false);
  const fold = foldAt(text);
  const folded = !open && fold < text.length;
  const visible = folded ? text.slice(0, fold).trimEnd() : text;
  const host = hostOf(article?.url ?? null);
  // LinkedIn draws the card for a post that links its article.
  const linked = Boolean(article?.url && text.includes(article.url));
  return (
    <section aria-label="LinkedIn preview" className="li">
      <p className="li__label">How it looks on LinkedIn</p>
      <article className="li__post">
        <header className="li__head">
          <span aria-hidden className="li__avatar">
            {initials(name)}
          </span>
          <span className="li__who">
            <span className="li__name-line">
              <strong className="li__name">{name}</strong>
              <span className="li__degree"> • You</span>
            </span>
            {role ? <span className="li__role">{role}</span> : null}
            <span className="li__time">
              Now • <Icon d={ICONS.globe} label="Anyone" />
            </span>
          </span>
          <span aria-hidden className="li__corner">
            <Icon d={ICONS.more} />
            <Icon d={ICONS.close} />
          </span>
        </header>
        <p className="li__text" data-empty={text.trim() ? undefined : ""}>
          {text.trim() ? withLinks(visible) : (placeholder ?? null)}
          {folded ? (
            <>
              {"…"}
              <button
                className="li__more"
                onClick={() => setOpen(true)}
                type="button"
              >
                more
              </button>
            </>
          ) : null}
        </p>
        {linked && article ? (
          <div className="li__card">
            {article.image ? (
              <img
                alt=""
                className="li__card-image"
                height={628}
                src={article.image}
                width={1200}
              />
            ) : null}
            <span className="li__card-words">
              <span className="li__card-title">{article.title}</span>
              {host ? <span className="li__card-host">{host}</span> : null}
            </span>
          </div>
        ) : null}
        <footer className="li__bar">
          {(
            [
              ["like", "Like"],
              ["comment", "Comment"],
              ["repost", "Repost"],
              ["send", "Send"],
            ] as const
          ).map(([icon, label]) => (
            <span className="li__action" key={icon}>
              <Icon d={ICONS[icon]} />
              {label}
            </span>
          ))}
        </footer>
      </article>
    </section>
  );
}
