import { Pool } from "pg";
import { createPretextAuth, sendResetEmail } from "./auth.ts";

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
  const from = process.env.PRETEXT_EMAIL_FROM?.trim();
  const database = new Pool({
    connectionString: required("PRETEXT_DATABASE_URL"),
    max: 3,
  });
  const auth = createPretextAuth(
    { baseURL, database, secret },
    (email, url) => {
      if (!(apiKey && from)) {
        throw new Error(
          "Set RESEND_API_KEY and PRETEXT_EMAIL_FROM to send reset emails."
        );
      }
      return sendResetEmail(apiKey, from, email, url);
    }
  );
  return { auth, database };
}
