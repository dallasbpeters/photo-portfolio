import { Pool } from "pg";
import { createPretextAuth, mailFromOf, sendResetEmail } from "./auth.ts";

function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Set ${name} for Pretext authentication.`);
  }
  return value;
}

export function productionAuth() {
  const baseURL = required("BETTER_AUTH_URL");
  const secret = required("BETTER_AUTH_SECRET");
  // Mail is optional: without it sign-in works and only password reset fails.
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = mailFromOf(process.env);
  const database = new Pool({
    connectionString: required("PRETEXT_DATABASE_URL"),
    max: 3,
  });
  const auth = createPretextAuth(
    { baseURL, database, secret },
    (email, url) => {
      if (!(apiKey && from)) {
        throw new Error(
          "Set RESEND_API_KEY and PRETEXT_EMAIL_FROM (or RESEND_FROM_EMAIL) to send reset emails."
        );
      }
      return sendResetEmail(apiKey, from, email, url);
    }
  );
  return { auth, database };
}

/** Sets each account's password; returns how many accounts changed. */
export async function setPasswords(
  { auth, database }: ReturnType<typeof productionAuth>,
  emails: readonly string[],
  password: string
) {
  const hash = await (await auth.$context).password.hash(password);
  const result = await database.query(
    `UPDATE account SET password = $1 WHERE "providerId" = 'credential' AND "userId" IN (SELECT id FROM "user" WHERE email = ANY($2))`,
    [hash, emails]
  );
  return result.rowCount ?? 0;
}
