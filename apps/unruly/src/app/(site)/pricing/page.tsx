import type { Metadata } from "next";
import { Button } from "@/components/kit/Button";
import { DEFAULT_SEAT_CENTS, money, PLANS, TRIAL_DAYS } from "@/lib/plans";
import { billingConfig } from "@/lib/settings";

export const metadata: Metadata = { title: "Pricing · Unruly Authors" };
export const dynamic = "force-dynamic";

/** Who to write to about Enterprise: UNRULY_SALES_EMAIL, or the first admin. */
const salesEmail = () =>
  process.env.UNRULY_SALES_EMAIL ||
  (process.env.ADMIN_EMAILS ?? "").split(",")[0]?.trim() ||
  "";

/** Two plans: Team, per author by card; Enterprise, agreed with us. */
export default async function PricingPage() {
  const { seatCents } = await billingConfig(DEFAULT_SEAT_CENTS);
  const sales = salesEmail();
  return (
    <main className="site__main">
      <section className="site__band">
        <p className="site__eyebrow">Pricing</p>
        <h1 className="site__title">Pay for the people who post.</h1>
        <p className="site__lede">
          One price for each person with an account, each month. Start with a{" "}
          {TRIAL_DAYS}-day free trial.
        </p>
        <div className="plans">
          <article className="plan">
            <h2 className="plan__name">{PLANS.team.name}</h2>
            <p className="plan__price">
              {money(seatCents)}
              <span className="plan__unit"> per author, a month</span>
            </p>
            <p className="plan__blurb">{PLANS.team.blurb}</p>
            <ul className="ticks">
              {PLANS.team.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <Button href="/sign-up" variant="primary">
              Start the {TRIAL_DAYS}-day free trial
            </Button>
          </article>
          <article className="plan">
            <h2 className="plan__name">{PLANS.enterprise.name}</h2>
            <p className="plan__price">
              Talk to us
              <span className="plan__unit"> for a yearly price</span>
            </p>
            <p className="plan__blurb">{PLANS.enterprise.blurb}</p>
            <ul className="ticks">
              {PLANS.enterprise.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            {sales ? (
              <Button
                href={`mailto:${sales}?subject=Unruly%20Authors%20Enterprise`}
                variant="secondary"
              >
                Ask about Enterprise
              </Button>
            ) : null}
          </article>
        </div>
        <p className="site__note">
          Prices in US dollars, before tax. Seats follow your team: add a person
          and the next bill is a little more, remove one and it is a little
          less. Cancel at any time from Billing.
        </p>
      </section>
    </main>
  );
}
