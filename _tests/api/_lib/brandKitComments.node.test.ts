import { afterEach, expect, it, vi } from "vitest";

const outbox = vi.hoisted(
  () => [] as { html: string; text: string; to?: string }[]
);

vi.mock("../../../api/_lib/email.js", () => ({
  sendEmail: (email: { html: string; text: string; to?: string }) => {
    outbox.push(email);
  },
}));

const { kitCommentAction } = await import(
  "../../../api/_lib/brandKitComments.js"
);
const { getSite } = await import("../../../api/_lib/site.js");

afterEach(() => {
  outbox.length = 0;
});

it("emails the shared clients when the studio starts a logo comment", async () => {
  const sql = (parts: TemplateStringsArray) => {
    const query = parts.join(" ");
    if (query.includes("SELECT name FROM brand_kits")) {
      return [{ name: "Studio Kit" }];
    }
    if (query.includes("INSERT INTO brand_kit_comments")) {
      return [{ id: "00000000-0000-4000-8000-000000000004" }];
    }
    if (query.includes("FROM brand_members m")) {
      return [{ email: "client@example.com" }];
    }
    return [];
  };

  const result = await kitCommentAction(
    sql as never,
    "00000000-0000-4000-8000-000000000003",
    {
      anchor: "logo-option",
      body: "Here is the first direction to review.",
      comment: "add",
      emailClients: true,
      section: "Logo selection",
    },
    "owner@example.com"
  );

  const { ownerName } = getSite();
  expect(result.status).toBe(201);
  expect(result.body).toMatchObject({ emailed: true });
  expect(outbox[0]?.to).toBe("client@example.com");
  expect(outbox[0]?.html).toContain(
    `${ownerName} left a comment on a logo option`
  );
  expect(outbox[0]?.text).toContain("Here is the first direction to review.");
});

it("names the site owner in an emailed reply to a client comment", async () => {
  const parentId = "00000000-0000-4000-8000-000000000001";
  const sql = (parts: TemplateStringsArray) => {
    const query = parts.join(" ");
    if (query.includes("SELECT c.id, c.anchor")) {
      return [
        {
          anchor: "logo",
          client_email: "client@example.com",
          id: parentId,
          kit_name: "Studio Kit",
          section: "deliverables",
        },
      ];
    }
    if (query.includes("INSERT INTO brand_kit_comments")) {
      return [{ id: "00000000-0000-4000-8000-000000000002" }];
    }
    return [];
  };

  const result = await kitCommentAction(
    sql as never,
    "00000000-0000-4000-8000-000000000003",
    { body: "I made the change.", comment: "reply", id: parentId },
    "owner@example.com"
  );

  const { ownerName } = getSite();
  expect(result.status).toBe(201);
  expect(outbox[0]?.html).toContain(`${ownerName} replied to a comment`);
  expect(outbox[0]?.text).toContain(`${ownerName} replied to a comment`);
  expect(outbox[0]?.html).not.toContain("Your designer");
  expect(outbox[0]?.text).not.toContain("Your designer");
});
