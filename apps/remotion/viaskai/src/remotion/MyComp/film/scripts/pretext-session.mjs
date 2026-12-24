// Signs in to the local Pretext (apps/pretext, `pnpm dev --port 5199`) with
// its local film test account, and saves the session for the recorder.
import { readFileSync } from "node:fs";
import { chromium } from "/Users/dallas/Development/addison-photos/node_modules/playwright/index.mjs";

const APP = process.env.PRETEXT_URL ?? "http://localhost:5199";
const ACCOUNT =
  "/Users/dallas/Development/addison-photos/apps/pretext/.local/auth/film-test-account.txt";
const text = readFileSync(ACCOUNT, "utf8");
const email = text.match(/email: (.+)/)?.[1]?.trim();
const password = text.match(/password: (.+)/)?.[1]?.trim();
export const SESSION = new URL("../out/pretext-session.json", import.meta.url)
  .pathname;

export async function signIn() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(APP);
  await page.getByPlaceholder("Enter your email address").fill(email);
  await page.getByPlaceholder("Enter your password").fill(password);
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.waitForURL(/dashboard/, { timeout: 20_000 });
  await page.context().storageState({ path: SESSION });
  await browser.close();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await signIn();
  console.log("Signed in; session saved.");
}
