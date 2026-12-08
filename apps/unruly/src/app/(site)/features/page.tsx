import type { Metadata } from "next";
import { Button } from "@/components/kit/Button";
import { SITE_PICTURES } from "@/components/site/pictures";

export const metadata: Metadata = { title: "Features · Unruly Authors" };

/**
 * Every part of Unruly Authors, for the people who buy it: a two-column
 * grid of pictures, edge to edge, each with what that part does laid over
 * it; then the guardrails. Nothing
 * here is promised that the app doesn't do.
 */

const FEATURES = [
  {
    lines: [
      "The pattern of the day: the headline that ties the morning together.",
      "A trust stamp on every story: independent lab, reporting, pre-print or vendor claim.",
      "Sorted into what to read closely, what buyers saw, and what to use.",
      "From your company's own source, its database or feed, and each author's own feeds.",
    ],
    picture: SITE_PICTURES.brief,
    summary: "One sourced brief for the whole team, every morning.",
    title: "The daily brief",
  },
  {
    lines: [
      "Three angles: add first-hand experience, push back, or explain it plainly.",
      "A first draft from the story's facts, with gaps only the author can fill.",
      "Checks as they type: length, gaps left, restricted words, the opening line.",
      "The source sits beside the draft the whole time.",
    ],
    picture: SITE_PICTURES.desk,
    summary: "From headline to a draft in the author's own voice.",
    title: "The drafting desk",
  },
  {
    lines: [
      "Send any draft for review before it goes out.",
      "Reviewers approve it, or send it back with a note.",
      "Authors hear by email the moment it's decided.",
    ],
    picture: SITE_PICTURES.redPen,
    summary: "An approval step where your policy needs one.",
    title: "Review and approval",
  },
  {
    lines: [
      "A LinkedIn preview, cut exactly where LinkedIn cuts it.",
      "Post to LinkedIn opens the author's own post box with the words in it.",
      "A Substack preview, and a Note ready to paste.",
      "Every post keeps the story it came from, in the author's history.",
    ],
    picture: SITE_PICTURES.phonePost,
    summary: "Published by the author, from their own account.",
    title: "Publishing",
  },
  {
    lines: [
      "Name, role and the topics their brief covers.",
      "Past posts, so drafts sound like them.",
      "Their own news feeds, added and removed by them.",
      "A never-in-a-post list: client names, unreleased products, prices.",
    ],
    picture: SITE_PICTURES.podium,
    summary: "Each author's voice, set once and kept.",
    title: "My Voice",
  },
  {
    lines: [
      "Only your company's email domains can join.",
      "Add people, assign roles, block access or reset a password.",
      "Every author's role and drafts in one list.",
      "Per-seat billing through Stripe, managed by your admins.",
    ],
    picture: SITE_PICTURES.admin,
    summary: "Who's in, what they can do, and what it costs.",
    title: "Admin and access",
  },
  {
    lines: [
      "Add to Slack: pick a channel, and updates arrive there.",
      "Microsoft Teams channels, through a Teams workflow.",
      "Zapier, Make or any tool that takes a signed webhook.",
      "Choose which updates go where: reviews, posts, new people.",
    ],
    picture: SITE_PICTURES.integrations,
    summary: "Your team hears what's happening where it already works.",
    title: "Integrations",
  },
  {
    lines: [
      "Colors, type, buttons and logo come from your brand kit.",
      "A kit change shows in the app within a minute, with no release.",
      "Emails to your team carry the same brand.",
    ],
    picture: SITE_PICTURES.brand,
    summary: "It looks like your company, because it reads your brand.",
    title: "Built on your brand",
  },
];

const GUARDRAILS = [
  ["Nothing posts automatically.", "The last click is always the author's."],
  ["Every claim is labelled.", "Before anyone writes a word."],
  ["Sources stay attached.", "From the first word to the last."],
  ["Restricted words never ship.", "A draft that uses one can't go out."],
];

export default function FeaturesPage() {
  return (
    <main className="site__main">
      <section className="site__band site__intro site__intro--features">
        <p className="site__eyebrow">Features</p>
        <h1 className="site__title">
          Everything your experts need to publish with confidence.
        </h1>
        <p className="site__lede">
          A sourced brief, a draft in each author's voice, an approval step, and
          the controls your brand and legal teams expect. Here is every part of
          it, as it works today.
        </p>
      </section>

      <section aria-label="What it does" className="site__band features">
        <ol className="features__grid">
          {FEATURES.map((f, i) => (
            <li className="feature" key={f.title}>
              <img
                alt=""
                className="feature__picture"
                height={768}
                loading="lazy"
                src={f.picture}
                width={1024}
              />
              <div className="feature__words">
                <p className="feature__number">
                  {String(i + 1).padStart(2, "0")}
                </p>
                <h2 className="feature__title">{f.title}</h2>
                <p className="feature__summary">{f.summary}</p>
                <ul className="ticks feature__list">
                  {f.lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="guardrails"
        className="site__band site__band--ink"
      >
        <div className="site__head">
          <p className="site__eyebrow">Built for brand safety</p>
          <h2 className="site__heading" id="guardrails">
            Guardrails, on by default.
          </h2>
        </div>
        <ul className="rules">
          {GUARDRAILS.map(([rule, why]) => (
            <li className="rule" key={rule}>
              <strong className="rule__line">{rule}</strong>
              <span className="rule__why">{why}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="site__band cta">
        <h2 className="site__heading">See it on tomorrow morning's news.</h2>
        <div className="site__actions">
          <Button href="/sign-up" variant="primary">
            Start your team
          </Button>
          <Button href="/pricing" variant="teritiary">
            See pricing
          </Button>
        </div>
      </section>
    </main>
  );
}
