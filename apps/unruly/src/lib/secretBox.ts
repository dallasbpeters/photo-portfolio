import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

/**
 * Secrets typed into the Admin page — a database password, a feed token,
 * a webhook's signing key — are kept encrypted (AES-256-GCM), so a copy of
 * the database alone gives none of them away. The key is SETTINGS_KEY, or
 * else one made from BETTER_AUTH_SECRET. Change either and the stored
 * secrets can't be read: type them in again.
 */

const VERSION = "v1";

const keyFrom = (
  source = process.env.SETTINGS_KEY || process.env.BETTER_AUTH_SECRET
) => {
  if (!source) {
    throw new Error(
      "Set BETTER_AUTH_SECRET (or SETTINGS_KEY) to keep secrets."
    );
  }
  return createHash("sha256").update(`unruly-settings:${source}`).digest();
};

export const seal = (plain: string, key = keyFrom()): string => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [VERSION, iv, cipher.getAuthTag(), body]
    .map((part) =>
      typeof part === "string" ? part : part.toString("base64url")
    )
    .join(":");
};

export const open = (sealed: string, key = keyFrom()): string => {
  const [version, iv, tag, body] = sealed.split(":");
  if (version !== VERSION || !iv || !tag || body === undefined) {
    throw new Error("Not a sealed secret.");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(iv, "base64url")
  );
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(body, "base64url")),
    decipher.final(),
  ]).toString("utf8");
};

/** A new random secret, for a webhook. */
export const newSecret = (prefix: string) =>
  `${prefix}_${randomBytes(24).toString("base64url")}`;

/** How a delivery is signed: `sha256=` and the HMAC of the exact body. */
export const signatureOf = (secret: string, body: string) =>
  `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

/** Compares two secrets in steady time, so timing gives nothing away. */
export const sameSecret = (given: string, expected: string) => {
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b) && given.length === expected.length;
};
