import { expect, it } from "vitest";
import { originOf } from "../../../api/_lib/clientAuth";
import {
  collectionShareEmail,
  recipeShareEmail,
} from "../../../api/_lib/clientPortalEmail";
import { getSite } from "../../../api/_lib/site";
import { clientAuthSchema } from "../../../db/clientAuthSchema";

/** Client sign-in: the invite that signs in, the tables Better Auth reads. */

it("invites with a link that signs the client in, not a Google sign-in", () => {
  const email = collectionShareEmail({
    canUpload: false,
    name: "Spring shoot",
    signsIn: true,
    to: "client@example.com",
    url: "https://site.example/api/client-auth/magic-link/verify?token=t",
  });
  expect(email.text).toContain("magic-link/verify?token=t");
  expect(email.text).toContain("no password needed");
  expect(email.text).not.toContain("Google");
});

it("says what a client can do with a recipe", () => {
  const email = recipeShareEmail({
    name: "Chairs",
    signsIn: true,
    to: "client@example.com",
    url: "https://site.example/verify",
  });
  expect(email.text).toContain("make your own pictures with it");
  expect(email.text).not.toContain("approve");
});

it("names Better Auth's models as its Drizzle adapter looks them up", () => {
  expect(Object.keys(clientAuthSchema).sort()).toEqual([
    "client_auth_account",
    "client_auth_session",
    "client_auth_user",
    "client_auth_verification",
  ]);
});

const reached = (host: string, proto = "https") =>
  originOf({
    headers: { "x-forwarded-host": host, "x-forwarded-proto": proto },
  } as never);

it("builds links back to the site's own address it was reached on", () => {
  const [own] = getSite().origins;
  expect(reached(new URL(own ?? "").host)).toBe(own);
});

it("never builds a link to a host the request made up", () => {
  expect(reached("attacker.example")).toBe(getSite().origins[0]);
});

it("builds links to a local dev server", () => {
  expect(reached("localhost:5173", "http")).toBe("http://localhost:5173");
});
