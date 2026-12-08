import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Button } from "@/components/kit/Button";
import { SITE_PICTURES } from "@/components/site/pictures";
import { PatternCard, StoryCard } from "@/components/Wire";
import { auth } from "@/lib/auth";
import { loadBrief } from "@/stories/load";

export const dynamic = "force-dynamic";

/**
 * The front door, written for the people who buy it: marketing,
 * communications and sales leaders. What it is for the company, the Wire as
 * it looks this morning (the real cards, not a picture of them), how a story
 * becomes a post, the guardrails, and the controls an admin has. Someone
 * signed in goes straight to the Wire.
 */

const STEPS = [
  {
    body: "Each morning, the stories that matter in your market, sorted into what to read closely, what your buyers have already seen, and what to use in content. Every one names its source.",
    picture: SITE_PICTURES.wire,
    title: "Get the brief",
  },
  {
    body: "Pick an angle: add first-hand experience, push back, or explain it plainly. The first draft is built from the story's facts and the author's own voice, with gaps only they can fill.",
    picture: SITE_PICTURES.desk,
    title: "Draft in their voice",
  },
  {
    body: "Send it for review when your policy asks for it. See it exactly as LinkedIn will show it. Then the author publishes from their own account.",
    picture: SITE_PICTURES.post,
    title: "Approve and publish",
  },
];

const RULES = [
  [
    "Nothing posts automatically.",
    "Every post is published by its author, from their own account.",
  ],
  [
    "Every claim is labelled.",
    "Independent lab, reporting, pre-print or vendor claim, visible before anyone writes a word.",
  ],
  [
    "Sources stay attached.",
    "The original story sits beside the draft from the first word to the last.",
  ],
  [
    "Restricted words never ship.",
    "A draft with blanks, or with a word on the never-list (client names, unreleased products, pricing), can't go out.",
  ],
];

const COMPANY = [
  "Only your company's email domains can join.",
  "Admins add people, assign roles and remove access in one click.",
  "Review and approval before anything goes live, with alerts in Slack or Microsoft Teams.",
  "See every author, their role, and the drafts they have in progress.",
  "Per-seat pricing that grows with the team.",
];

export default async function HomePage() {
  const asked = await headers();
  const session = await auth().api.getSession({ headers: asked });
  if (session) {
    redirect("/wire");
  }
  // No team's stories on a public page: the samples show what the Wire is.
  const brief = await loadBrief(null);
  const pattern = brief.stories.find((s) => s.pattern);
  const stories = brief.stories.filter((s) => !s.pattern).slice(0, 2);
  return (
    <main className="site__main">
      <section className="hero">
        <div className="hero__words">
          <p className="site__eyebrow">
            Employee thought leadership, without the risk
          </p>
          <h1 className="site__title">
            Turn your experts into your most trusted voice.
          </h1>
          <p className="site__lede">
            Buyers trust people more than logos. Unruly Authors gives the people
            who know your market a sourced daily brief, a first draft in their
            own voice, and an approval step your brand team controls. They post
            under their own name. Your company earns credibility that ads can't
            buy.
          </p>
          <div className="site__actions">
            <Button href="/sign-up" variant="primary">
              Start your team
            </Button>
            <Button href="/pricing" variant="teritiary">
              See pricing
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
          <p className="site__eyebrow">The daily brief, this morning</p>
          <h2 className="site__heading" id="wire-preview">
            Every claim, stamped with who made it.
          </h2>
          <p className="site__lede">
            Your team reads one sourced brief: independent research, reporting,
            pre-prints and vendor claims, each labelled, so nobody repeats a
            sales pitch as fact.
          </p>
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
            From headline to published post in minutes, not days.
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
          <p className="site__eyebrow">Built for brand safety</p>
          <h2 className="site__heading" id="rules">
            Guardrails your legal team can sign off on.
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
          <p className="site__eyebrow">
            For marketing and communications leaders
          </p>
          <h2 className="site__heading" id="company">
            Scale your expertise without losing control.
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
          Your experts already know what your market needs to hear.
        </h2>
        <p className="site__lede">
          Give them the brief, the draft and the guardrails. They bring the
          judgement.
        </p>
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
