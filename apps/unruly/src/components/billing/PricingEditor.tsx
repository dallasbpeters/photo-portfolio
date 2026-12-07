"use client";
import Link from "next/link";
import { type ReactNode, useId, useState } from "react";
import { type BillingResult, savePricing } from "@/app/billing-actions";
import { Button } from "@/components/kit/Button";
import {
  CURRENCIES,
  type Currency,
  INTERVALS,
  type Interval,
  money,
  type Pricing,
} from "@/lib/pricing";

/**
 * Every word and number on the Pricing page and in a checkout, edited in
 * one form and saved together. A price changed here is for new plans; a
 * plan already started keeps its price, as Stripe does.
 */

type Run = (job: () => Promise<BillingResult>) => void;

function Group({ children, title }: { children: ReactNode; title: string }) {
  return (
    <fieldset className="setting__group">
      <legend className="setting__legend">{title}</legend>
      {children}
    </fieldset>
  );
}

function Text({
  hint,
  label,
  long,
  onChange,
  value,
}: {
  hint?: string;
  label: string;
  long?: boolean;
  onChange: (value: string) => void;
  value: string;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint ? <span className="field__hint">{hint}</span> : null}
      {long ? (
        <textarea
          className="input textarea-primary"
          id={id}
          onChange={(e) => onChange(e.target.value)}
          rows={4}
          value={value}
        />
      ) : (
        <input
          className="input input-primary"
          id={id}
          onChange={(e) => onChange(e.target.value)}
          value={value}
        />
      )}
    </div>
  );
}

function Check({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: boolean) => void;
  value: boolean;
}) {
  return (
    <label className="topic">
      <input
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
        type="checkbox"
      />
      {label}
    </label>
  );
}

const featureText = (features: string[]) => features.join("\n");
const featureList = (text: string) => text.split("\n");

export function PricingEditor({
  initial,
  run,
}: {
  initial: Pricing;
  run: Run;
}) {
  const [p, setP] = useState(initial);
  const [price, setPrice] = useState((initial.team.seatCents / 100).toString());
  const team = (patch: Partial<Pricing["team"]>) =>
    setP((was) => ({ ...was, team: { ...was.team, ...patch } }));
  const ent = (patch: Partial<Pricing["enterprise"]>) =>
    setP((was) => ({ ...was, enterprise: { ...was.enterprise, ...patch } }));
  const page = (patch: Partial<Pricing["page"]>) =>
    setP((was) => ({ ...was, page: { ...was.page, ...patch } }));
  const checkout = (patch: Partial<Pricing["checkout"]>) =>
    setP((was) => ({ ...was, checkout: { ...was.checkout, ...patch } }));
  const cents = Math.round(Number(price) * 100);
  const save = () =>
    run(() =>
      savePricing({
        ...p,
        team: { ...p.team, seatCents: Number.isFinite(cents) ? cents : -1 },
      })
    );

  return (
    <form
      aria-label="Plans and pricing"
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <h2 className="heading">Plans and the Pricing page</h2>
      <p className="hint">
        Everything on <Link href="/pricing">/pricing</Link> and in a checkout.
      </p>

      <Group title="Team: the price">
        <div className="panel__row">
          <label className="field">
            Price per seat
            <input
              className="input input-primary billing__price"
              inputMode="decimal"
              onChange={(e) => setPrice(e.target.value)}
              value={price}
            />
          </label>
          <label className="field">
            Currency
            <select
              className="input input-primary"
              onChange={(e) => team({ currency: e.target.value as Currency })}
              value={p.team.currency}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Charged
            <select
              className="input input-primary"
              onChange={(e) => team({ interval: e.target.value as Interval })}
              value={p.team.interval}
            >
              {INTERVALS.map((i) => (
                <option key={i} value={i}>
                  Every {i}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="panel__row">
          <label className="field">
            Free trial (days, 0 for none)
            <input
              className="input input-primary billing__price"
              inputMode="numeric"
              onChange={(e) => team({ trialDays: Number(e.target.value) })}
              value={p.team.trialDays}
            />
          </label>
          <label className="field">
            Fewest seats paid for
            <input
              className="input input-primary billing__price"
              inputMode="numeric"
              onChange={(e) => team({ minSeats: Number(e.target.value) })}
              value={p.team.minSeats}
            />
          </label>
        </div>
        <p className="hint">
          Shows as{" "}
          {Number.isFinite(cents) && cents > 0
            ? money(cents, p.team.currency)
            : "—"}{" "}
          {p.team.unit}, every {p.team.interval}.
        </p>
      </Group>

      <Group title="Team: the words">
        <div className="panel__row">
          <Text
            label="Name"
            onChange={(name) => team({ name })}
            value={p.team.name}
          />
          <Text
            label="After the price"
            onChange={(unit) => team({ unit })}
            value={p.team.unit}
          />
          <Text
            label="Button"
            onChange={(button) => team({ button })}
            value={p.team.button}
          />
        </div>
        <Text
          label="One line"
          onChange={(blurb) => team({ blurb })}
          value={p.team.blurb}
        />
        <Text
          hint="One per line."
          label="What's in it"
          long
          onChange={(t) => team({ features: featureList(t) })}
          value={featureText(p.team.features)}
        />
      </Group>

      <Group title="Enterprise">
        <Check
          label="Show Enterprise on the Pricing page"
          onChange={(shown) => ent({ shown })}
          value={p.enterprise.shown}
        />
        {p.enterprise.shown ? (
          <>
            <div className="panel__row">
              <Text
                label="Name"
                onChange={(name) => ent({ name })}
                value={p.enterprise.name}
              />
              <Text
                label="In place of a price"
                onChange={(priceLabel) => ent({ priceLabel })}
                value={p.enterprise.priceLabel}
              />
              <Text
                label="After it"
                onChange={(priceNote) => ent({ priceNote })}
                value={p.enterprise.priceNote}
              />
            </div>
            <div className="panel__row">
              <Text
                hint="The button writes here. Empty hides the button."
                label="Contact email"
                onChange={(contactEmail) => ent({ contactEmail })}
                value={p.enterprise.contactEmail}
              />
              <Text
                label="Button"
                onChange={(button) => ent({ button })}
                value={p.enterprise.button}
              />
            </div>
            <Text
              label="One line"
              onChange={(blurb) => ent({ blurb })}
              value={p.enterprise.blurb}
            />
            <Text
              hint="One per line."
              label="What's in it"
              long
              onChange={(t) => ent({ features: featureList(t) })}
              value={featureText(p.enterprise.features)}
            />
          </>
        ) : null}
      </Group>

      <Group title="The Pricing page">
        <div className="panel__row">
          <Text
            label="Above the headline"
            onChange={(eyebrow) => page({ eyebrow })}
            value={p.page.eyebrow}
          />
          <Text
            label="Headline"
            onChange={(headline) => page({ headline })}
            value={p.page.headline}
          />
        </div>
        <Text
          label="Under the headline"
          long
          onChange={(lede) => page({ lede })}
          value={p.page.lede}
        />
        <Text
          label="Small print"
          long
          onChange={(note) => page({ note })}
          value={p.page.note}
        />
      </Group>

      <Group title="Checkout">
        <Text
          hint="On the checkout page, the invoice and the card statement."
          label="Product name"
          onChange={(productName) => checkout({ productName })}
          value={p.checkout.productName}
        />
        <Check
          label="Let people type a promotion code"
          onChange={(promotionCodes) => checkout({ promotionCodes })}
          value={p.checkout.promotionCodes}
        />
        <Check
          label="Ask for a billing address"
          onChange={(collectAddress) => checkout({ collectAddress })}
          value={p.checkout.collectAddress}
        />
        <Check
          label="Add tax with Stripe Tax (turn on Stripe Tax in Stripe first)"
          onChange={(automaticTax) => checkout({ automaticTax })}
          value={p.checkout.automaticTax}
        />
      </Group>

      <div className="actions actions--end">
        <Button
          href="/pricing"
          rel="noopener"
          target="_blank"
          variant="teritiary"
        >
          Open the Pricing page
        </Button>
        <Button type="submit" variant="primary">
          Save plans and page
        </Button>
      </div>
    </form>
  );
}
