"use client";
import { type ReactNode, useState } from "react";
import type { LinkedArticle } from "./LinkedInPreview";
import "./SubstackPreview.css";

/**
 * The post as a Substack Note: the author's head, the words in Substack's
 * system type, cut where Notes put "See more", the link card Notes draw for
 * a linked article (site, title, thumbnail), and the row of quiet actions.
 * Substack's own look on purpose, not the app's.
 */

const FOLD_LINES = 8;
const FOLD_CHARS = 520;
const LINKY = /(https?:\/\/[^\s)]+)/g;
const WWW = /^www\./;

const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

const hostOf = (url: string | null) => {
  try {
    return url ? new URL(url).hostname.replace(WWW, "") : null;
  } catch {
    return null;
  }
};

const foldAt = (text: string) => {
  const lines = text.split("\n");
  if (lines.length > FOLD_LINES) {
    return lines.slice(0, FOLD_LINES).join("\n").length;
  }
  return text.length > FOLD_CHARS ? FOLD_CHARS : text.length;
};

const withLinks = (text: string): ReactNode[] =>
  text.split(LINKY).map((part, i) =>
    part.startsWith("http") ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: pieces of one string, in order
      <span className="ss__link" key={i}>
        {part}
      </span>
    ) : (
      part
    )
  );

const Icon = ({ d }: { d: string }) => (
  <svg
    aria-hidden
    className="ss__icon"
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="1.8"
    viewBox="0 0 24 24"
  >
    <path d={d} />
  </svg>
);

const ICONS = {
  comment: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z",
  heart:
    "M12 20s-7-4.4-9.2-8.6C1.4 8.6 3.2 5 6.6 5c2 0 3.4 1.2 5.4 3.2C14 6.2 15.4 5 17.4 5c3.4 0 5.2 3.6 3.8 6.4C19 15.6 12 20 12 20z",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  restack:
    "M4 9l3-3 3 3M7 6v9a3 3 0 0 0 3 3h7M20 15l-3 3-3-3M17 18V9a3 3 0 0 0-3-3H7",
  share: "M12 4v11M7 9l5-5 5 5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4",
};

export function SubstackPreview({
  article,
  name,
  placeholder,
  text,
}: {
  article?: LinkedArticle | null;
  name: string;
  placeholder?: string;
  text: string;
}) {
  const [open, setOpen] = useState(false);
  const fold = foldAt(text);
  const folded = !open && fold < text.length;
  const visible = folded ? text.slice(0, fold).trimEnd() : text;
  const host = hostOf(article?.url ?? null);
  const linked = Boolean(article?.url && text.includes(article.url));
  const empty = !text.trim();
  return (
    <section aria-label="Substack preview" className="ss">
      <p className="li__label">How it looks as a Substack Note</p>
      <article className="ss__note">
        <header className="ss__head">
          <span aria-hidden className="ss__avatar">
            {initials(name)}
          </span>
          <span className="ss__who">
            <strong className="ss__name">{name}</strong>
            <span className="ss__time"> · now</span>
          </span>
          <span aria-hidden className="ss__corner">
            <Icon d={ICONS.more} />
          </span>
        </header>
        <p className="ss__text" data-empty={empty ? "" : undefined}>
          {empty ? (placeholder ?? null) : withLinks(visible)}
          {folded ? (
            <>
              {"… "}
              <button
                className="ss__more"
                onClick={() => setOpen(true)}
                type="button"
              >
                See more
              </button>
            </>
          ) : null}
        </p>
        {linked && article ? (
          <div className="ss__card">
            <div className="ss__card-words">
              {host ? (
                <span className="ss__card-host">
                  <Icon d={ICONS.link} />
                  {host}
                </span>
              ) : null}
              <span className="ss__card-title">{article.title}</span>
            </div>
            {article.image ? (
              <img
                alt=""
                className="ss__card-image"
                height={80}
                src={article.image}
                width={80}
              />
            ) : null}
          </div>
        ) : null}
        <footer aria-hidden className="ss__bar">
          <span className="ss__actions">
            <Icon d={ICONS.heart} />
            <Icon d={ICONS.comment} />
            <Icon d={ICONS.restack} />
          </span>
          <Icon d={ICONS.share} />
        </footer>
      </article>
    </section>
  );
}
