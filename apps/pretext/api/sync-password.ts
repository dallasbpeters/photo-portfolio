import { productionAuth, setPasswords } from "../server/production.ts";
import { demoEmails, passwordFrom, secretMatches } from "../server/sync.ts";

let runtime: ReturnType<typeof productionAuth> | undefined;

const reply = (status: number, body: object) =>
  Response.json(body, { headers: { "Cache-Control": "no-store" }, status });

/** POST { password } with the shared secret: sets the demo accounts' password. */
export default {
  async fetch(request: Request) {
    if (request.method !== "POST") {
      return reply(405, { error: "Method not allowed" });
    }
    if (
      !secretMatches(
        request.headers.get("authorization"),
        process.env.PRETEXT_SYNC_SECRET?.trim()
      )
    ) {
      return reply(401, { error: "Unauthorized" });
    }
    const emails = demoEmails(process.env.PRETEXT_DEMO_EMAILS);
    if (!emails.length) {
      return reply(503, { error: "Set PRETEXT_DEMO_EMAILS to sync." });
    }
    const password = passwordFrom(await request.json().catch(() => null));
    if (!password) {
      return reply(400, { error: "Send a password of 4 to 200 characters." });
    }
    runtime ??= productionAuth();
    const updated = await setPasswords(runtime, emails, password);
    return reply(200, { updated });
  },
};
