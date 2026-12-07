"use client";
import Link from "next/link";
import { useState } from "react";
import type { Brief } from "@/stories/load";
import { PILES, type Pile, type Story } from "@/stories/model";
import { TrustStamp } from "./TrustStamp";
import "./Wire.css";

/**
 * The morning brief: the pattern that ties the day together, then every
 * story in its pile. Each story says who is making the claim, and opens on
 * the Desk to become a post.
 */

type Shown = "all" | Pile;

const deskHref = (id: string) => `/desk/${encodeURIComponent(id)}`;

const tabLabel = (pile: Shown): string => (pile === "all" ? "All" : pile);

/** One story as one row: who says it, what it says, and Draft. */
function StoryRow({ story }: { story: Story }) {
  return (
    <li className="row">
      <TrustStamp trust={story.trust} />
      <div className="row__words">
        <Link className="row__title" href={deskHref(story.id)}>
          {story.title}
        </Link>
        <p className="row__summary">{story.summary}</p>
      </div>
      <Link
        className="button button-teritiary button--small"
        href={deskHref(story.id)}
      >
        Draft
      </Link>
    </li>
  );
}

export function Wire({ brief }: { brief: Brief }) {
  const [shown, setShown] = useState<Shown>("all");
  const pattern = brief.stories.find((s) => s.pattern);
  const rest = brief.stories.filter((s) => !s.pattern);
  const listed = shown === "all" ? rest : rest.filter((s) => s.pile === shown);
  const count = (pile: Shown) =>
    pile === "all" ? rest.length : rest.filter((s) => s.pile === pile).length;
  return (
    <main className="screen">
      <div className="screen__head">
        <h1 className="title">The Wire</h1>
        <p className="hint">
          Each story says who is making the claim. Pick one to post about.
        </p>
      </div>
      {brief.sample ? (
        <p className="notice">
          {brief.error
            ? `Showing sample stories: ${brief.error}.`
            : "Showing sample stories. Mitch's stories connect here once access is set."}
        </p>
      ) : null}
      {pattern ? (
        <section aria-label="Pattern of the day" className="pattern">
          <span className="stamp pattern__stamp">Pattern of the day</span>
          <div className="pattern__words">
            <h2 className="pattern__title">{pattern.title}</h2>
            <p className="pattern__summary">{pattern.summary}</p>
          </div>
          <Link
            className="button button--small pattern__go"
            href={deskHref(pattern.id)}
          >
            Draft
          </Link>
        </section>
      ) : null}
      <section aria-label="Stories" className="wire">
        <div aria-label="Piles" className="tabs" role="tablist">
          {(["all", ...PILES] as Shown[]).map((pile) => (
            <button
              aria-selected={shown === pile}
              className="tab"
              key={pile}
              onClick={() => setShown(pile)}
              role="tab"
              type="button"
            >
              {tabLabel(pile)}
              <span className="tab__count">{count(pile)}</span>
            </button>
          ))}
        </div>
        <ul className="wire__list">
          {listed.map((story) => (
            <StoryRow key={story.id} story={story} />
          ))}
        </ul>
        {listed.length === 0 ? (
          <p className="hint">Nothing in this pile today.</p>
        ) : null}
      </section>
    </main>
  );
}
