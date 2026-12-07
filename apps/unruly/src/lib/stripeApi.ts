import { createHmac } from "node:crypto";
import { sameSecret } from "./secretBox";

/**
 * Stripe's REST API, through fetch: no SDK. Stripe takes form-encoded
 * bodies with nested keys (line_items[0][price_data][currency]=usd), and
 * signs its webhooks with `t=<time>,v1=<HMAC of "time.body">`.
 */

type Param = string | number | boolean | null | undefined | Params | Param[];
export interface Params {
  [key: string]: Param;
}

/** Nested params as Stripe's form encoding. */
export const formOf = (params: Params, prefix = ""): URLSearchParams => {
  const out = new URLSearchParams();
  const walk = (value: Param, key: string) => {
    if (value === null || value === undefined) {
      return;
    }
    if (Array.isArray(value)) {
      for (const [i, v] of value.entries()) {
        walk(v, `${key}[${i}]`);
      }
      return;
    }
    if (typeof value === "object") {
      for (const [k, v] of Object.entries(value)) {
        walk(v, key ? `${key}[${k}]` : k);
      }
      return;
    }
    out.append(key, String(value));
  };
  walk(params, prefix);
  return out;
};

export const stripeCall = async <T>(
  key: string,
  path: string,
  params?: Params,
  method: "GET" | "POST" | "DELETE" = params ? "POST" : "GET"
): Promise<T> => {
  if (!key) {
    throw new Error("Billing isn't set up: add a Stripe key on Billing.");
  }
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    body: method === "POST" && params ? formOf(params) : undefined,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    method,
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json().catch(() => ({}))) as {
    error?: { message?: string };
  } & T;
  if (!response.ok) {
    throw new Error(
      body.error?.message ?? `Stripe answered ${response.status}`
    );
  }
  return body;
};

const TOLERANCE_S = 300;

/** True when Stripe signed this exact body, within five minutes. */
export const stripeSigned = (
  header: string | null,
  body: string,
  secret: string,
  nowS = Math.floor(Date.now() / 1000)
) => {
  if (!(header && secret)) {
    return false;
  }
  const parts = header.split(",").map((p) => p.split("="));
  const time = Number(parts.find(([k]) => k === "t")?.[1]);
  if (!Number.isFinite(time) || Math.abs(nowS - time) > TOLERANCE_S) {
    return false;
  }
  const expected = createHmac("sha256", secret)
    .update(`${time}.${body}`)
    .digest("hex");
  return parts.some(([k, v]) => k === "v1" && v && sameSecret(v, expected));
};
