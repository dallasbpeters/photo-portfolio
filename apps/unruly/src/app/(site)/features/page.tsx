import type { Metadata } from "next";
import { Button } from "@/components/kit/Button";
import { SITE_PICTURES } from "@/components/site/pictures";

export const metadata: Metadata = { title: "Features · Unruly Authors" };

/**
 * Every part of Unruly Authors, as it is built today: nothing here is
 * promised that the app doesn't do.
 */

const FEATURES = [
  {
    id: "wire",
    lines: [
      "The pattern of the day: the headline that ties the morning's stories together.",
      "A trust stamp on every story: independent lab, reporting, pre-print or vendor claim.",
      "Piles to work from: read deeply, your buyers saw this, use in your content, know this exists.",
      "Stories from your company's own source, read straight from its database or feed.",
    ],
    picture: SITE_PICTURES.wire,
    summary:
      "The morning's news in your field, every story saying who is making the claim.",
    title: "The Wire",
  },
  {
    id: "desk",
    lines: [
      "The source and its bias check beside the draft, the whole time.",
      "Three angles: add what I've seen, push back, explain it simply.",
      "A first draft from the story's own words, with [gaps] only you can fill; Next gap jumps to each.",
      "Checks as you type: LinkedIn's 3,000 characters, gaps left, words that never go in a post, an opening too long for “see more”.",
      "A LinkedIn preview, cut where LinkedIn cuts it.",
      "Post to LinkedIn opens LinkedIn's own post box with your words in it. Or copy the text, or send it for review.",
    ],
    picture: SITE_PICTURES.desk,
    summary: "Where one story becomes a post that sounds like you.",
    title: "The Desk",
  },
  {
    id: "published",
    lines: [
      "Posted, in review and drafts, each in its own list.",
      "Every post keeps the story it came from.",
      "Open any draft and carry on where you left it. Drafts save as you type.",
    ],
    picture: SITE_PICTURES.published,
    summary:
      "Each person's own history: what went out, when, and what is still open.",
    title: "Published",
  },
  {
    id: "voice",
    lines: [
      "Your name and role, as your posts show them.",
      "The topics your brief covers.",
      "Your past posts, kept with your account.",
      "Your never-in-a-post words: a draft that uses one can't be posted.",
    ],
    picture: SITE_PICTURES.voice,
    summary: "Set it up once. Change it whenever you like.",
    title: "My Voice",
  },
  {
    id: "admins",
    lines: [
      "Only your company's email domains can make an account; admins can add anyone.",
      "Make and unmake admins, block and unblock, set a new password, delete an account.",
      "See everyone's role, drafts and join date in one list.",
      "No admin can lock themselves out: your own account is managed by another admin.",
    ],
    picture: SITE_PICTURES.admin,
    summary: "What the company sees, and what it controls.",
    title: "For admins",
  },
  {
    id: "brand",
    lines: [
      "Colours, type, buttons and logo come from the brand kit, live.",
      "A change in the kit shows in the app within a minute, with no release.",
      "Story pictures made by a model trained on the brand.",
    ],
    picture: SITE_PICTURES.brand,
    summary: "It looks like your company, because it reads your brand kit.",
    title: "Built on your brand",
  },
];

export default function FeaturesPage() {
  return (
    <main className="site__main">
      <section className="site__band site__intro">
        <p className="site__eyebrow">Features</p>
        <h1 className="site__title">Everything it does. Nothing it doesn't.</h1>
        <p className="site__lede">
          Unruly Authors turns the morning's news into posts your people write
          and send themselves. Here is every part of it.
        </p>
        <nav aria-label="Features" className="site__chips">
          {FEATURES.map((f) => (
            <a className="site__chip" href={`#${f.id}`} key={f.id}>
              {f.title}
            </a>
          ))}
        </nav>
      </section>
      {FEATURES.map((f, i) => (
        <section
          aria-labelledby={`${f.id}-title`}
          className={`site__band split${i % 2 ? "split--flip" : ""}`}
          id={f.id}
          key={f.id}
        >
          <img
            alt=""
            className="split__picture"
            height={768}
            src={f.picture}
            width={1024}
          />
          <div className="split__words">
            <p className="site__eyebrow">{String(i + 1).padStart(2, "0")}</p>
            <h2 className="site__heading" id={`${f.id}-title`}>
              {f.title}
            </h2>
            <p className="site__lede">{f.summary}</p>
            <ul className="ticks">
              {f.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </section>
      ))}
      <section className="site__band cta">
        <h2 className="site__heading">Start with tomorrow morning's Wire.</h2>
        <Button href="/sign-up" variant="teritiary">
          Make an account
        </Button>
      </section>
    </main>
  );
}
