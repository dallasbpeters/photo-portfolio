import { expect, it } from "vitest";
import { makePass, passHolds } from "../../api/sanity-preview.js";

it("accepts its own pass until it expires, and nothing else", () => {
  const now = 1_700_000_000_000;
  const pass = makePass("key", now);
  expect(passHolds("key", pass, now + 1000)).toBe(true);
  expect(passHolds("key", pass, now + 9 * 3_600_000)).toBe(false);
  expect(passHolds("other", pass, now)).toBe(false);
  const [expires] = pass.split(".");
  expect(
    passHolds("key", `${Number(expires) + 1}.${pass.split(".")[1]}`, now)
  ).toBe(false);
  expect(passHolds("key", undefined, now)).toBe(false);
  expect(passHolds("key", "nonsense", now)).toBe(false);
});
