import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  escapeHtml,
  htmlOf,
  sendEmail,
} from "../../../../../apps/unruly/src/lib/email";
import {
  accessEmail,
  answerEmail,
  inviteEmail,
  resetEmail,
  reviewEmail,
  welcomeEmail,
} from "../../../../../apps/unruly/src/lib/emails";

/** Mail goes through Resend only with a key, and never stops the caller. */

const ADA = { email: "ada@example.com", name: "Ada Lovelace" };
const LINK = "https://unruly.test/api/auth/reset-password/abc?callbackURL=x";
const SCRIPT_TAG = /<script>/;

const env = { ...process.env };

beforeEach(() => {
  process.env.RESEND_API_KEY = "re_test_key";
  process.env.UNRULY_EMAIL_FROM = "";
});

afterEach(() => {
  process.env = { ...env };
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const answering = (status: number, body: unknown) => {
  const fetchMock = vi.fn(() =>
    Promise.resolve(new Response(JSON.stringify(body), { status }))
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

it("sends nothing, and says why, without a key", async () => {
  delete process.env.RESEND_API_KEY;
  const fetchMock = answering(200, { id: "x" });
  const sent = await sendEmail(welcomeEmail(ADA, "https://unruly.test"));
  expect(sent).toEqual({ sent: false, why: "RESEND_API_KEY is not set" });
  expect(fetchMock).not.toHaveBeenCalled();
});

it("posts the message to Resend with the key, from the app's address", async () => {
  const fetchMock = answering(200, { id: "email_1" });
  const sent = await sendEmail(welcomeEmail(ADA, "https://unruly.test"));
  expect(sent).toEqual({ id: "email_1", sent: true });
  const [url, init] = fetchMock.mock.calls[0] as unknown as [
    string,
    RequestInit,
  ];
  expect(url).toBe("https://api.resend.com/emails");
  expect((init.headers as Record<string, string>).Authorization).toBe(
    "Bearer re_test_key"
  );
  const body = JSON.parse(String(init.body));
  expect(body.from).toBe("Unruly Authors <unruly@dallaspeters.com>");
  expect(body.to).toEqual(["ada@example.com"]);
  expect(body.subject).toBe("Welcome to Unruly Authors");
  expect(body.text).toContain("Hi Ada,");
  expect(body.text).toContain("Set up My Voice: https://unruly.test/voice");
  expect(body.text).toContain("1. Set up My Voice");
  expect(body.html).toContain('href="https://unruly.test/voice"');
});

it("reports Resend's refusal instead of throwing", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  answering(403, { message: "The domain is not verified" });
  const sent = await sendEmail(resetEmail(ADA, LINK));
  expect(sent).toEqual({ sent: false, why: "The domain is not verified" });
});

it("reports a network failure instead of throwing", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
  const sent = await sendEmail(resetEmail(ADA, LINK));
  expect(sent).toEqual({ sent: false, why: "offline" });
});

it("sends nothing when there is no one to send to", async () => {
  const fetchMock = answering(200, { id: "x" });
  const sent = await sendEmail(reviewEmail([], "Ada", "A story", LINK));
  expect(sent).toEqual({ sent: false, why: "no one to send to" });
  expect(fetchMock).not.toHaveBeenCalled();
});

it("escapes what people typed before it goes into the HTML", () => {
  expect(escapeHtml(`<b>"Tom" & 'Jerry'</b>`)).toBe(
    "&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;"
  );
  const html = htmlOf(
    answerEmail(ADA, "changes", {
      by: "Bo",
      note: "<script>alert(1)</script>",
      storyTitle: "Robots",
      url: LINK,
    })
  );
  expect(html).not.toMatch(SCRIPT_TAG);
});

it("names the admin in an invite, and carries the link", () => {
  const email = inviteEmail(ADA, "Dallas Peters", LINK);
  expect(email.subject).toBe("Dallas Peters added you to Unruly Authors");
  expect(email.action?.url).toBe(LINK);
});

it("tells a blocked person, with no link to an app they can't open", () => {
  const blocked = accessEmail(ADA, "blocked", "https://unruly.test");
  expect(blocked.subject).toBe("Your Unruly Authors account is blocked");
  expect(blocked.action).toBeUndefined();
  expect(accessEmail(ADA, "admin", "https://unruly.test").action?.url).toBe(
    "https://unruly.test/wire"
  );
});

it("puts the admin's note in a sent-back post, and leaves it out when empty", () => {
  const review = {
    by: "Bo",
    note: "Cut the last line.",
    storyTitle: "Robots",
    url: LINK,
  };
  expect(answerEmail(ADA, "changes", review).lines).toContain(
    '"Cut the last line."'
  );
  const approved = answerEmail(ADA, "approved", { ...review, note: "  " });
  expect(approved.subject).toBe("Your post is approved");
  expect(approved.lines).toHaveLength(2);
});

it("draws the brand: the kit's logo, its colours, the heading and steps", () => {
  const html = htmlOf(
    welcomeEmail(ADA, "https://unruly.test"),
    "https://unruly.test"
  );
  expect(html).toContain('src="https://unruly.test/api/brand-kit/logo"');
  expect(html).toContain("Your desk is ready");
  expect(html).toContain("border-top:4px solid #c63b2e");
  expect(html).toContain("border:1px solid #9e9a92");
  expect(html).toContain("background:#0b1112");
  expect((html.match(/<tr><td valign="top"/g) ?? []).length).toBe(3);
});
