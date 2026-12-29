import type { Money, PrintFile } from "../../../config/printers";

/** Prices, sizes and countries, in the visitor's own words. */

export const errorOf = (err: unknown, fallback: string): string =>
  err instanceof Error ? err.message : fallback;

export const priceOf = (money: Money | null | undefined): string => {
  if (!money) {
    return "No price";
  }
  try {
    return new Intl.NumberFormat(undefined, {
      currency: money.currency,
      style: "currency",
    }).format(Number(money.amount));
  } catch {
    return `${money.amount} ${money.currency}`;
  }
};

const MM = 25.4;

/** "89 × 51 mm (3.50 × 2.00 in)", or nothing when the file has no size. */
export const sizeOf = (file: PrintFile | undefined): string => {
  if (!(file?.widthIn && file.heightIn)) {
    return "";
  }
  const mm = (inches: number) => Math.round(inches * MM);
  return `${mm(file.widthIn)} × ${mm(file.heightIn)} mm (${file.widthIn.toFixed(2)} × ${file.heightIn.toFixed(2)} in)`;
};

/** Where prints can be sent, by country code. */
const COUNTRIES = [
  "GB",
  "IE",
  "US",
  "CA",
  "AU",
  "NZ",
  "DE",
  "FR",
  "NL",
  "BE",
  "ES",
  "IT",
  "PT",
  "AT",
  "CH",
  "DK",
  "SE",
  "NO",
  "FI",
  "PL",
] as const;

const countryNames = (() => {
  try {
    return new Intl.DisplayNames(undefined, { type: "region" });
  } catch {
    return null;
  }
})();

export const COUNTRY_OPTIONS = COUNTRIES.map((code) => ({
  label: countryNames?.of(code) ?? code,
  value: code,
}));

/** The visitor's own country, when the browser says it and we ship there. */
export const homeCountry = (): string => {
  const region =
    typeof navigator === "undefined"
      ? ""
      : (navigator.language.split("-")[1] ?? "").toUpperCase();
  return COUNTRIES.find((c) => c === region) ?? "GB";
};
