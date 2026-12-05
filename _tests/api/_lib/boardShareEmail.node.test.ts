import { afterEach, beforeEach, expect, it, vi } from "vitest";

/**
 * Sharing a board emails the person it was shared with: a new share sends
 * one Resend email with the board's link; changing their level sends none;
 * a site with no Resend key still shares, and says the email did not go.
 */

vi.mock("../../../api/_lib/site.js", () => {
  const site = {
    defaultAdminEmail: "dallaspeters@gmail.com",
    domain: "dallaspeters.com",
    emailFrom: "Dallas Peters <noreply@dallaspeters.com>",
    key: "dallas-images",
    name: "Dallas Peters",
    origins: [],
    ownerName: "Dallas",
    tagline: "Product Designer",
  };
  return {
    emailBrand: () => ({
      domain: site.domain,
      key: site.key,
      ownerName: site.ownerName,
      tagline: site.tagline,
    }),
    getSite: () => site,
  };
});

const { handleBoardMembers } = await import("../../../api/_lib/boardAccess.js");

const BOARD = "9a20cf5c-de81-4775-9d04-0757fd81c94b";
const fetchMock = vi.fn<typeof fetch>();

/** A database that has the board and remembers who it is shared with. */
const database = () => {
  const members = new Set<string>();
  const sql = (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join("?");
    if (text.includes("INSERT INTO users")) {
      return Promise.resolve([{ id: "user-1", role: "member" }]);
    }
    if (text.includes("SELECT 1 FROM board_members")) {
      return Promise.resolve(members.has(String(values[1])) ? [{}] : []);
    }
    if (text.includes("INSERT INTO board_members")) {
      members.add(String(values[1]));
      return Promise.resolve([]);
    }
    if (text.includes("SELECT title FROM boards")) {
      return Promise.resolve([{ title: "Viaskai landing page" }]);
    }
    // The member list.
    return Promise.resolve(
      [...members].map((id) => ({
        email: "vin@viask.ai",
        role: "viewer",
        user_id: id,
      }))
    );
  };
  return sql as never;
};

const share = async (sql: never, role = "viewer") => {
  let body: Record<string, unknown> = {};
  const res = {
    json: (b: Record<string, unknown>) => {
      body = b;
      return res;
    },
    setHeader: () => res,
    status: () => res,
  };
  await handleBoardMembers(
    sql,
    BOARD,
    {
      body: { email: "Vin@Viask.ai", role },
      headers: { host: "app.dallaspeters.com", "x-forwarded-proto": "https" },
      method: "POST",
      query: {},
    } as never,
    res as never
  );
  return body;
};

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

it("emails someone a board is newly shared with, with its link", async () => {
  vi.stubEnv("RESEND_API_KEY", "re_test");
  const sql = database();
  const first = await share(sql);
  expect(first.emailed).toBe("sent");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0] ?? [];
  expect(url).toBe("https://api.resend.com/emails");
  const mail = JSON.parse(String(init?.body));
  expect(mail.to).toEqual(["vin@viask.ai"]);
  expect(mail.subject).toBe('Dallas shared "Viaskai landing page" with you');
  expect(mail.text).toContain(
    `https://app.dallaspeters.com/admin/boards/${BOARD}`
  );
  expect(mail.html).toContain(`/admin/boards/${BOARD}`);
  expect(mail.text).toContain("Sign in with Google using vin@viask.ai");
  // Changing their level is not mailed.
  const again = await share(sql, "editor");
  expect(again.emailed).toBeUndefined();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("still shares when email isn't set up, and says the email did not go", async () => {
  vi.stubEnv("RESEND_API_KEY", "");
  const body = await share(database());
  expect(body.emailed).toBe("not-configured");
  expect(fetchMock).not.toHaveBeenCalled();
  expect(body.members).toHaveLength(1);
});

it("still shares when Resend refuses, and says the email failed", async () => {
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  fetchMock.mockResolvedValue(new Response("nope", { status: 500 }));
  const body = await share(database());
  expect(body.emailed).toBe("failed");
  expect(body.members).toHaveLength(1);
});
