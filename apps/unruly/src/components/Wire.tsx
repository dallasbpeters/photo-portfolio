"use client";
import Link from "next/link";
import type { CSSProperties } from "react";
import { useState } from "react";
import type { Brief } from "@/stories/load";
import { PILES, type Pile, type Story } from "@/stories/model";
import "./Wire.css";
import { Alert } from "@/components/kit/Alert";

/**
 * The morning brief, as the board draws it (the Unruly Authors page,
 * "The Wire"): the pattern of the day on the kit's Article Title card, the
 * piles as the kit's tabs, then each story on the kit's Page Article card
 * with its picture behind it. The cards are the kit's own markup and
 * classes (card-article-title, card-page-article, tabs-primary), so the kit
 * styles them; this adds only the picture and the headline face.
 */

type Shown = "all" | Pile;

const deskHref = (id: string, part = "") =>
  `/desk/${encodeURIComponent(id)}${part}`;

const byline = (story: Story) =>
  story.sources.length
    ? `Written by AI from ${story.sources.length} ${story.sources.length === 1 ? "source" : "sources"}`
    : "Written by AI";

/** The story's picture behind the card, dimmed so its words read. */
const picture = (story: Story): CSSProperties | undefined =>
  story.image
    ? ({ "--card-picture": `url("${story.image}")` } as CSSProperties)
    : undefined;

/** `actions={false}`: the card alone, for a picture of it (the marketing pages). */
interface CardProps {
  actions?: boolean;
  story: Story;
}

export function PatternCard({ actions = true, story }: CardProps) {
  return (
    <article
      aria-label="Pattern of the day"
      className="card-article-title wire__pattern"
    >
      <div className="card-article-title__slots">
        <div className="card-article-title__slot" data-led data-slot="header">
          <div className="card-article-title__lead card-article-title__text">
            <h2 className="card-article-title__title wire__headline">
              {story.title}
            </h2>
          </div>
          <div className="card-article-title__items" data-layout="column">
            <span className="card-article-title__header-1">
              Pattern of the day
            </span>
          </div>
        </div>
        <div className="card-article-title__slot" data-slot="body">
          <div className="card-article-title__items" data-layout="column">
            <p className="card-article-title__lead card-article-title__body">
              {story.summary}
            </p>
          </div>
        </div>
        <div className="card-article-title__slot" data-slot="footer">
          <div className="card-article-title__items" data-layout="row">
            {actions ? (
              <Link
                className="card-article-title__footer-1"
                href={deskHref(story.id)}
              >
                Draft a new post
              </Link>
            ) : null}
            <span className="card-article-title__footer-2">
              {byline(story)}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Draft, Bias Check and Full Text: what a reader of the Wire does next. */
function StoryActions({ story }: { story: Story }) {
  return (
    <>
      <Link className="card-page-article__footer-1" href={deskHref(story.id)}>
        Draft a new post
      </Link>
      <Link
        className="card-page-article__footer-2"
        href={deskHref(story.id, "#bias")}
      >
        Bias Check
      </Link>
      {story.url ? (
        <a
          className="card-page-article__footer-3"
          href={story.url}
          rel="noopener"
          target="_blank"
        >
          Full Text
        </a>
      ) : (
        <Link className="card-page-article__footer-3" href={deskHref(story.id)}>
          Full Text
        </Link>
      )}
    </>
  );
}

export function StoryCard({ actions = true, story }: CardProps) {
  return (
    <article
      className="card-page-article wire__story"
      data-picture={story.image ? "" : undefined}
      style={picture(story)}
    >
      <div className="card-page-article__slots">
        <div className="card-page-article__slot" data-led data-slot="header">
          <div className="card-page-article__lead card-page-article__text">
            <h3 className="card-page-article__title wire__headline">
              {story.title}
            </h3>
          </div>
          <div className="card-page-article__items" data-layout="column">
            <span className="card-page-article__header-1">{story.trust}</span>
          </div>
        </div>
        <div className="card-page-article__slot" data-slot="body">
          <div className="card-page-article__items" data-layout="column">
            <p className="card-page-article__lead card-page-article__body">
              {story.summary}
            </p>
          </div>
        </div>
        <div className="card-page-article__slot" data-slot="footer">
          <div className="card-page-article__items" data-layout="row">
            {actions ? <StoryActions story={story} /> : null}
            <span className="card-page-article__footer-4">{byline(story)}</span>
          </div>
        </div>
      </div>
    </article>
  );
}

export function Wire({ brief }: { brief: Brief }) {
  const [shown, setShown] = useState<Shown>("all");
  const pattern = brief.stories.find((s) => s.pattern);
  const rest = brief.stories.filter((s) => !s.pattern);
  const listed = shown === "all" ? rest : rest.filter((s) => s.pile === shown);
  const label = (pile: Shown) =>
    pile === "all" ? `All (${rest.length})` : pile;
  return (
    <main className="screen wire">
      <div className="screen__head">
        <h1 className="wire__title">The Wire</h1>
        <p className="wire__lede">
          This morning's news in your field. Every story says who is making the
          claim and how far to trust it, so what you post holds up.
        </p>
      </div>
      {brief.sample ? (
        <Alert>
          {brief.error
            ? `Showing sample stories: ${brief.error}.`
            : "Showing sample stories. Mitch's stories connect here once access is set."}
        </Alert>
      ) : null}
      {pattern ? <PatternCard story={pattern} /> : null}
      <nav aria-label="Piles" className="tabs-primary wire__tabs">
        {(["all", ...PILES] as Shown[]).map((pile) => (
          <button
            aria-current={shown === pile ? "page" : undefined}
            className="tabs-primary__tab"
            key={pile}
            onClick={() => setShown(pile)}
            type="button"
          >
            {label(pile)}
          </button>
        ))}
      </nav>
      <div className="wire__list">
        {listed.map((story) => (
          <StoryCard key={story.id} story={story} />
        ))}
        {listed.length === 0 ? (
          <p className="hint">Nothing in this pile today.</p>
        ) : null}
      </div>
    </main>
  );
}
