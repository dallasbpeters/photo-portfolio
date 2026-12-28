"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import {
  type PrintProduct,
  type PrintQuote,
  printerLabel,
  SHIPPING_METHODS,
  type ShippingMethod,
} from "../../../config/printers";
import type { PrintMockupKind } from "../../../config/printMockupPlan";
import { printOrdersApi } from "../../../services/printOrdersApi";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { OptionSelect } from "../../ui/option-select";
import { COUNTRY_OPTIONS, errorOf, homeCountry, priceOf } from "./printWords";

/**
 * Copies, where it goes, how fast, and the price, which follows each change
 * by itself. Then one button: pay on Stripe. The bar with the button stays
 * in view on a phone.
 */

const SHIPPING_WORDS: Record<string, string> = {
  Budget: "Budget",
  Express: "Express",
  Overnight: "Overnight",
  Standard: "Standard",
  StandardPlus: "Standard plus",
};

/** The quantities people order most, for each kind of print. */
const PRESETS: Record<PrintMockupKind, number[]> = {
  card: [10, 25, 50, 100],
  cards: [50, 100, 250, 500],
  envelope: [50, 100, 250, 500],
  framed: [1, 2, 3, 5],
  letterhead: [50, 100, 250, 500],
  poster: [1, 2, 5, 10],
};

export const firstCopies = (kind: PrintMockupKind): number =>
  PRESETS[kind][1] ?? 1;

const methodOf = (q: PrintQuote): ShippingMethod | undefined =>
  SHIPPING_METHODS.find((m) => m.toLowerCase() === q.method.toLowerCase());

/** Waits for typing to stop before asking the printer again. */
const useSettled = <T,>(value: T, ms = 400): T => {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
};

export function PrintOrderPanel({
  kind,
  kitId,
  product,
}: {
  kind: PrintMockupKind;
  kitId: string;
  product: PrintProduct;
}) {
  const [copies, setCopies] = useState(() => firstCopies(kind));
  const [country, setCountry] = useState(homeCountry);
  const [method, setMethod] = useState<ShippingMethod | null>(null);
  const [paying, setPaying] = useState(false);
  const asked = useSettled(copies);

  const quotes = useSWR(
    ["print-quote", kitId, product.id, asked, country],
    async () => {
      const found = await printOrdersApi.quote(kitId, {
        copies: asked,
        countryCode: country,
        productId: product.id,
      });
      return found.filter((q) => methodOf(q));
    },
    { keepPreviousData: true, revalidateOnFocus: false }
  );
  const offered = quotes.data ?? [];
  const picked =
    offered.find((q) => methodOf(q) === method) ?? offered[0] ?? null;
  const fresh = asked === copies && !quotes.isValidating;

  const pay = async () => {
    const shippingMethod = picked ? methodOf(picked) : undefined;
    if (!shippingMethod) {
      return;
    }
    setPaying(true);
    try {
      const { url } = await printOrdersApi.checkout(kitId, {
        copies,
        countryCode: country,
        productId: product.id,
        returnPath: window.location.pathname,
        shippingMethod,
      });
      if (!url) {
        throw new Error("Stripe gave no payment page");
      }
      window.location.assign(url);
    } catch (err) {
      toast.error(errorOf(err, "Could not open the payment page"));
      setPaying(false);
    }
  };

  return (
    <div className="print-order">
      <div className="print-order__field">
        <Label htmlFor="print-copies">Copies</Label>
        <div className="print-order__copies">
          {PRESETS[kind].map((n) => (
            <Button
              aria-pressed={copies === n}
              key={n}
              onClick={() => setCopies(n)}
              size="sm"
              variant={copies === n ? "selected" : "outline"}
            >
              {n}
            </Button>
          ))}
          <Input
            aria-label="Other number of copies"
            className="print-order__count"
            id="print-copies"
            max={10_000}
            min={1}
            onChange={(e) =>
              setCopies(
                Math.min(
                  10_000,
                  Math.max(1, Math.round(Number(e.target.value) || 1))
                )
              )
            }
            type="number"
            value={copies}
          />
        </div>
      </div>
      <div className="print-order__field">
        <Label htmlFor="print-country">Send to</Label>
        <OptionSelect
          id="print-country"
          onValueChange={setCountry}
          options={COUNTRY_OPTIONS}
          value={country}
        />
      </div>
      <fieldset className="print-order__field print-order__ship">
        <legend className="print-order__legend">Delivery</legend>
        {quotes.error ? (
          <p className="client-portal__note" role="alert">
            {errorOf(quotes.error, "Could not get a price")}
          </p>
        ) : null}
        {quotes.data && offered.length === 0 ? (
          <p className="client-portal__note">
            The printer does not send this there. Choose another country.
          </p>
        ) : null}
        {quotes.data ? null : (
          <p className="client-portal__note" role="status">
            Asking the printer for prices…
          </p>
        )}
        {offered.map((q) => (
          <label className="print-order__option" key={q.method}>
            <input
              checked={q === picked}
              className="print-order__radio"
              name="print-shipping"
              onChange={() => setMethod(methodOf(q) ?? null)}
              type="radio"
            />
            <span className="print-order__option-text">
              <span className="print-order__option-name">
                {SHIPPING_WORDS[q.method] ?? q.method}
              </span>
              <span className="client-portal__note">
                Printing {priceOf(q.items)} · delivery {priceOf(q.shipping)}
                {q.tax && Number(q.tax.amount) > 0
                  ? ` · tax ${priceOf(q.tax)}`
                  : ""}
              </span>
            </span>
            <span className="print-order__price">{priceOf(q.total)}</span>
          </label>
        ))}
      </fieldset>
      <div className="print-order__bar">
        <span aria-live="polite" className="print-order__total">
          {picked ? priceOf(picked.total) : ""}
        </span>
        <Button
          disabled={!(picked && fresh) || paying}
          onClick={() => void pay()}
          variant="default"
        >
          {paying ? "Opening the payment page…" : "Pay and print"}
        </Button>
      </div>
      <p className="client-portal__note">
        You enter your delivery address and card on Stripe's page.{" "}
        {printerLabel(product.service)} prints it when the payment goes through.
      </p>
    </div>
  );
}
