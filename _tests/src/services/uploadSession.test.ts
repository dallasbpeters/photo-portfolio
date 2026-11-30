import { expect, it } from "vitest";
import {
  SIGN_IN_AGAIN,
  sessionProblem,
  uploadFailure,
} from "../../../src/services/uploadSession";

const TRAILING_PADDING = /[=]+$/;

const tokenWith = (claims: object) =>
  `h.${btoa(JSON.stringify(claims)).replace(TRAILING_PADDING, "")}.s`;

it("asks for a new sign-in when the token is missing or ran out", () => {
  const now = 1_800_000_000_000;
  expect(sessionProblem(null, now)).toBe(SIGN_IN_AGAIN);
  expect(sessionProblem(tokenWith({ exp: now / 1000 - 1 }), now)).toBe(
    SIGN_IN_AGAIN
  );
  expect(sessionProblem(tokenWith({ exp: now / 1000 + 60 }), now)).toBeNull();
});

it("says sign in again for the blob helper's vague refusal", () => {
  expect(
    uploadFailure(
      new Error("Vercel Blob: Failed to  retrieve the client token")
    ).message
  ).toBe(SIGN_IN_AGAIN);
  expect(uploadFailure(new Error("network down")).message).toBe(
    "Upload failed: network down"
  );
});
