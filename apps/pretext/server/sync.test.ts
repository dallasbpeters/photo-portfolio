import assert from "node:assert/strict";
import { test } from "node:test";
import { demoEmails, passwordFrom, secretMatches } from "./sync.ts";

test("only the shared secret is accepted", () => {
  assert.equal(secretMatches("Bearer s3cret-value", "s3cret-value"), true);
  assert.equal(secretMatches("Bearer s3cret-valuE", "s3cret-value"), false);
  assert.equal(secretMatches("Bearer short", "s3cret-value"), false);
  assert.equal(secretMatches("s3cret-value", "s3cret-value"), false);
  assert.equal(secretMatches(null, "s3cret-value"), false);
  assert.equal(secretMatches("Bearer ", ""), false);
  assert.equal(secretMatches("Bearer x", undefined), false);
});

test("demo emails are trimmed, lowercased and never empty", () => {
  assert.deepEqual(demoEmails(" A@x.test, b@x.test ,,"), [
    "a@x.test",
    "b@x.test",
  ]);
  assert.deepEqual(demoEmails(undefined), []);
});

test("the password must be a string of a sane length", () => {
  assert.equal(passwordFrom({ password: "PretextReview!" }), "PretextReview!");
  assert.equal(passwordFrom({ password: "abc" }), null);
  assert.equal(passwordFrom({ password: "x".repeat(201) }), null);
  assert.equal(passwordFrom({ password: 1234 }), null);
  assert.equal(passwordFrom(null), null);
});
