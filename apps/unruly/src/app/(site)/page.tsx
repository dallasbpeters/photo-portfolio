import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Button } from "@/components/kit/Button";
import { SITE_PICTURES } from "@/components/site/pictures";
import { PatternCard, StoryCard } from "@/components/Wire";
import { auth } from "@/lib/auth";
import { loadBrief } from "@/stories/load";

export const dynamic = "force-dynamic";

/**
 * The front door: what Unruly Authors is, the Wire as it looks this
 * morning (the real cards, not a picture of them), how a story becomes a
 * post, what it never does, and what a company gets. Someone signed in goes
 * straight to the Wire.
 */

const STEPS = [
  {
    body: "The day's stories in your field, sorted into piles: read deeply, your buyers saw this, use in your content, know this exists. Each one says who is making the claim.",
    picture: SITE_PICTURES.wire,
    title: "Read the Wire",
  },
  {
    body: "Add what you've seen, push back, or explain it simply. You get a first draft built from the story's own words, with gaps only you can fill.",
    picture: SITE_PICTURES.desk,
    title: "Pick an angle",
  },
  {
    body: "See how it reads in a LinkedIn feed, cut where LinkedIn cuts it. Then post. The app opens LinkedIn with your words in it, and you press Post.",
    picture: SITE_PICTURES.post,
    title: "Post it yourself",
  },
];

const RULES = [
  [
    "Nothing posts on your behalf.",
    "The last click is always yours, on LinkedIn.",
  ],
  [
    "Every claim carries its stamp.",
    "Independent lab, reporting, pre-print or vendor claim.",
  ],
  [
    "The source stays attached.",
    "The story sits beside the draft from first word to last.",
  ],
  [
    "A draft with gaps can't go out.",
    "Nor can one that uses a word on your never-in-a-post list.",
  ],
];

const COMPANY = [
  "Only your company's email domains can make an account.",
  "Admins add people, make admins, block accounts and set new passwords.",
  "Each author keeps a list of words that never go in a post: customer names, unannounced products, prices.",
  "See everyone's role and how many drafts they have going.",
];

export default async function HomePage() {
  const asked = await headers();
  const session = await auth().api.getSession({ headers: asked });
  if (session) {
    redirect("/wire");
  }
  const brief = await loadBrief();
  const pattern = brief.stories.find((s) => s.pattern);
  const stories = brief.stories.filter((s) => !s.pattern).slice(0, 2);
  return (
    <main className="site__main">
      <section className="hero">
        <div className="hero__words">
          <p className="site__eyebrow">An Unruly Chain product</p>
          <h1 className="site__title">
            Post what you know. Under your own name.
          </h1>
          <p className="site__lede">
            Every morning, the news in your field, each story stamped with who
            is making the claim. Pick one, pick an angle, and finish a draft
            that sounds like you. Then post it to LinkedIn yourself.
          </p>
          <div className="site__actions">
            <Button href="/sign-up" variant="primary">
              Make an account
            </Button>
            <Button href="/features" variant="teritiary">
              See what it does
            </Button>
          </div>
        </div>
        <img
          alt=""
          className="hero__picture"
          height={768}
          src={SITE_PICTURES.hero}
          width={1024}
        />
      </section>

      <section
        aria-labelledby="wire-preview"
        className="site__band site__band--sunk"
      >
        <div className="site__head">
          <p className="site__eyebrow">The Wire, this morning</p>
          <h2 className="site__heading" id="wire-preview">
            Who said it, and how far to trust it.
          </h2>
        </div>
        {/* The real cards, as the app draws them; a preview, not a page to use. */}
        <div className="wire preview" inert>
          {pattern ? <PatternCard actions={false} story={pattern} /> : null}
          <div className="wire__list preview__list">
            {stories.map((story) => (
              <StoryCard actions={false} key={story.id} story={story} />
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="how" className="site__band">
        <div className="site__head">
          <p className="site__eyebrow">How it works</p>
          <h2 className="site__heading" id="how">
            One story. One angle. One post.
          </h2>
        </div>
        <ol className="steps">
          {STEPS.map((step, i) => (
            <li className="step" key={step.title}>
              <img
                alt=""
                className="step__picture"
                height={768}
                src={step.picture}
                width={1024}
              />
              <p className="step__number">{String(i + 1).padStart(2, "0")}</p>
              <h3 className="step__title">{step.title}</h3>
              <p className="step__body">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="rules" className="site__band site__band--ink">
        <div className="site__head">
          <p className="site__eyebrow">What it will not do</p>
          <h2 className="site__heading" id="rules">
            Rules it keeps, so your name stays yours.
          </h2>
        </div>
        <ul className="rules">
          {RULES.map(([rule, why]) => (
            <li className="rule" key={rule}>
              <strong className="rule__line">{rule}</strong>
              <span className="rule__why">{why}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="company" className="site__band split">
        <img
          alt=""
          className="split__picture"
          height={768}
          src={SITE_PICTURES.admin}
          width={1024}
        />
        <div className="split__words">
          <p className="site__eyebrow">For the company</p>
          <h2 className="site__heading" id="company">
            The people who know the work, posting about it.
          </h2>
          <ul className="ticks">
            {COMPANY.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <Button href="/features#admins" variant="teritiary">
            What admins can do
          </Button>
        </div>
      </section>

      <section className="site__band cta">
        <h2 className="site__heading">
          Your people already know things worth saying.
        </h2>
        <Button href="/sign-up" variant="primary">
          Make an account
        </Button>
      </section>
    </main>
  );
}
