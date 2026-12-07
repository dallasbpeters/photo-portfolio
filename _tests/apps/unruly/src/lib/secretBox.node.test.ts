import { createHash, createHmac } from "node:crypto";
import { afterEach, expect, it } from "vitest";
import {
  newSecret,
  open,
  sameSecret,
  seal,
  signatureOf,
} from "../../../../../apps/unruly/src/lib/secretBox";

/** Secrets from the Admin page are kept sealed, and deliveries are signed. */

const env = { ...process.env };
afterEach(() => {
  process.env = { ...env };
});

const keyOf = (text: string) => createHash("sha256").update(text).digest();

it("opens what it sealed, and the stored text gives nothing away", () => {
  process.env.BETTER_AUTH_SECRET = "test-secret-one";
  const sealed = seal("postgresql://reader:hunter2@host/db");
  expect(sealed).not.toContain("hunter2");
  expect(sealed.startsWith("v1:")).toBe(true);
  expect(open(sealed)).toBe("postgresql://reader:hunter2@host/db");
});

it("seals the same text differently each time", () => {
  process.env.BETTER_AUTH_SECRET = "test-secret-one";
  expect(seal("token")).not.toBe(seal("token"));
});

it("won't open with another key, or a changed box", () => {
  const sealed = seal("token", keyOf("a"));
  expect(() => open(sealed, keyOf("b"))).toThrow();
  const [v, iv, tag, body] = sealed.split(":");
  const changed = [v, iv, tag, `${body}AA`].join(":");
  expect(() => open(changed, keyOf("a"))).toThrow();
  expect(() => open("not sealed", keyOf("a"))).toThrow();
});

it("needs a key to seal anything", () => {
  delete process.env.BETTER_AUTH_SECRET;
  delete process.env.SETTINGS_KEY;
  expect(() => seal("x")).toThrow("BETTER_AUTH_SECRET");
});

it("signs a body the way a receiver checks it", () => {
  const body = '{"event":"ping"}';
  const expected = createHmac("sha256", "s3cret").update(body).digest("hex");
  expect(signatureOf("s3cret", body)).toBe(`sha256=${expected}`);
});

it("compares secrets exactly", () => {
  const secret = newSecret("unruly_in");
  expect(secret.startsWith("unruly_in_")).toBe(true);
  expect(sameSecret(secret, secret)).toBe(true);
  expect(sameSecret(`${secret}x`, secret)).toBe(false);
  expect(sameSecret("", secret)).toBe(false);
});
