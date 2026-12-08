"use client";
import type { CSSProperties } from "react";
import { useState } from "react";
import type { Brief } from "@/stories/load";
import { PILES, type Pile, type Story } from "@/stories/model";
import "./Wire.css";
import { Alert } from "@/components/kit/Alert";
import { Card, type CardAction } from "@/components/kit/Card";

/**
 * The morning brief, as the board draws it (the Unruly Authors page,
 * "The Wire"): the pattern of the day on the kit's Article Title card, the
 * piles as the kit's tabs, then each story on the kit's Page Article card
 * with its picture behind it. The cards are the kit's own markup and
 * classes (card-article-title, card-page-article, tabs-primary), so the kit
 * styles them; this adds only the picture and the headline face.
 */

type Shown = "all" | "mine" | Pile;

const deskHref = (id: string, part = "") =>
  `/desk/${encodeURIComponent(id)}${part}`;

const byline = (story: Story) => {
  if (story.mine) {
    return `From ${story.sources[0]?.name ?? "your feeds"}`;
  }
  return story.sources.length
    ? `Written by AI from ${story.sources.length} ${story.sources.length === 1 ? "source" : "sources"}`
    : "Written by AI";
};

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
    <Card
      actions={
        actions ? [{ href: deskHref(story.id), label: "Draft a new post" }] : []
      }
      aria-label="Pattern of the day"
      byline={byline(story)}
      className="wire__pattern"
      headingLevel={2}
      label="Pattern of the day"
      title={story.title}
      titleClassName="wire__headline"
      variant="article-title"
    >
      {story.summary}
    </Card>
  );
}

/** Draft, Bias Check and Full Text: what a reader of the Wire does next. */
const storyActions = (story: Story): CardAction[] => [
  { href: deskHref(story.id), label: "Draft a new post" },
  { href: deskHref(story.id, "#bias"), label: "Bias Check" },
  story.url
    ? { external: true, href: story.url, label: "Full Text" }
    : { href: deskHref(story.id), label: "Full Text" },
];

export function StoryCard({ actions = true, story }: CardProps) {
  return (
    <Card
      actions={actions ? storyActions(story) : []}
      byline={byline(story)}
      className="wire__story"
      data-picture={story.image ? "" : undefined}
      label={story.trust}
      style={picture(story)}
      title={story.title}
      titleClassName="wire__headline"
      variant="page-article"
    >
      {story.summary}
    </Card>
  );
}

export function Wire({ brief }: { brief: Brief }) {
  const [shown, setShown] = useState<Shown>("all");
  const pattern = brief.stories.find((s) => s.pattern);
  const rest = brief.stories.filter((s) => !s.pattern);
  const mine = rest.filter((s) => s.mine);
  const listed = (() => {
    if (shown === "all") {
      return rest;
    }
    return shown === "mine" ? mine : rest.filter((s) => s.pile === shown);
  })();
  const label = (pile: Shown) => {
    if (pile === "all") {
      return `All (${rest.length})`;
    }
    return pile === "mine" ? `Your feeds (${mine.length})` : pile;
  };
  // "Your feeds" shows once the person has stories of their own.
  const tabs: Shown[] = [
    "all",
    ...(mine.length ? ["mine" as const] : []),
    ...PILES,
  ];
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
        {tabs.map((pile) => (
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
