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
  const apiKey = required("RESEND_API_KEY");
  const from = required("PRETEXT_EMAIL_FROM");
  const database = new Pool({
    connectionString: required("PRETEXT_DATABASE_URL"),
    max: 3,
  });
  const auth = createPretextAuth({ baseURL, database, secret }, (email, url) =>
    sendResetEmail(apiKey, from, email, url)
  );
  return { auth, database };
}
