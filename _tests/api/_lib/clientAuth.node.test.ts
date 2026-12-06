import { expect, it } from "vitest";
import { originOf } from "../../../api/_lib/clientAuth";
import { collectionShareEmail } from "../../../api/_lib/clientPortalEmail";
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

it("names Better Auth's models as its Drizzle adapter looks them up", () => {
  expect(Object.keys(clientAuthSchema).sort()).toEqual([
    "client_auth_account",
    "client_auth_session",
    "client_auth_user",
    "client_auth_verification",
  ]);
});

it("builds links back to the address the site was reached on", () => {
  expect(
    originOf({
      headers: {
        "x-forwarded-host": "www.example.com",
        "x-forwarded-proto": "https",
      },
    } as never)
  ).toBe("https://www.example.com");
});
