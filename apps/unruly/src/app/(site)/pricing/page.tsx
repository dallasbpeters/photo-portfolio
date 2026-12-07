import type { Metadata } from "next";
import { Button } from "@/components/kit/Button";
import { INTERVAL_WORD, money } from "@/lib/pricing";
import { billingConfig } from "@/lib/settings";

export const metadata: Metadata = { title: "Pricing · Unruly Authors" };
export const dynamic = "force-dynamic";

/**
 * The plans, every word and number from Admin → Billing: Team, paid per
 * seat by card; Enterprise, agreed with you (shown only when switched on).
 */
export default async function PricingPage() {
  const { pricing } = await billingConfig();
  const { enterprise, page, team } = pricing;
  return (
    <main className="site__main">
      <section className="site__band">
        {page.eyebrow ? <p className="site__eyebrow">{page.eyebrow}</p> : null}
        <h1 className="site__title">{page.headline}</h1>
        {page.lede ? <p className="site__lede">{page.lede}</p> : null}
        <div className="plans">
          <article className="plan">
            <h2 className="plan__name">{team.name}</h2>
            <p className="plan__price">
              {money(team.seatCents, team.currency)}
              <span className="plan__unit">
                {" "}
                {team.unit}, {INTERVAL_WORD[team.interval]}
              </span>
            </p>
            <p className="plan__blurb">{team.blurb}</p>
            <ul className="ticks">
              {team.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <Button href="/sign-up" variant="primary">
              {team.button}
            </Button>
          </article>
          {enterprise.shown ? (
            <article className="plan">
              <h2 className="plan__name">{enterprise.name}</h2>
              <p className="plan__price">
                {enterprise.priceLabel}
                {enterprise.priceNote ? (
                  <span className="plan__unit"> {enterprise.priceNote}</span>
                ) : null}
              </p>
              <p className="plan__blurb">{enterprise.blurb}</p>
              <ul className="ticks">
                {enterprise.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              {enterprise.contactEmail ? (
                <Button
                  href={`mailto:${enterprise.contactEmail}?subject=${encodeURIComponent(`Unruly Authors ${enterprise.name}`)}`}
                  variant="secondary"
                >
                  {enterprise.button}
                </Button>
              ) : null}
            </article>
          ) : null}
        </div>
        {page.note ? <p className="site__note">{page.note}</p> : null}
      </section>
    </main>
  );
}
