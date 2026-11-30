import { beforeAll, describe, expect, it } from "vitest";
import { gate, rowToShare, type ShareRow } from "../../../api/_lib/galleries";
import { hashPassword, passFor } from "../../../api/_lib/reviewAccess";

/**
 * Who gets into a client gallery. The SQL itself was run against a scratch
 * Postgres when this was built; these pin the rules around it.
 */

beforeAll(() => {
  process.env.JWT_SECRET ??= "test-secret";
});

const row = (over: Partial<ShareRow> = {}): ShareRow => ({
  access: null,
  allow_downloads: true,
  client_email: null,
  client_name: null,
  client_note: null,
  collection_id: "c0000000-0000-0000-0000-000000000000",
  created_at: "2026-11-30T12:00:00Z",
  expires_at: null,
  id: "s0000000-0000-0000-0000-000000000000",
  last_viewed_at: null,
  message: "",
  pick_limit: null,
  revoked_at: null,
  submitted_at: null,
  title: "Smith wedding",
  token: "AbCdEfGhIjKlMnOpQrSt-_",
  view_count: 0,
  ...over,
});

describe("gate", () => {
  it("lets anyone with the link in when there is no password", () => {
    expect(gate(row(), null)).toBeNull();
  });

  it("hides a missing or turned-off link the same way", () => {
    expect(gate(null, null)?.status).toBe(404);
    expect(
      gate(row({ revoked_at: "2026-11-30T12:00:00Z" }), null)?.status
    ).toBe(404);
  });

  it("says when a link has expired", () => {
    const answer = gate(
      row({ expires_at: "2026-11-01T00:00:00Z" }),
      null,
      new Date("2026-11-30T00:00:00Z")
    );
    expect(answer?.status).toBe(410);
  });

  it("asks for the password, and opens with a pass for the current one", () => {
    const access = hashPassword("pass1");
    const locked = row({ access });
    expect(gate(locked, null)).toEqual({
      body: { locked: true, title: "Smith wedding" },
      status: 401,
    });
    expect(gate(locked, passFor(locked.id, access))).toBeNull();
    // A new password ends the old pass.
    const changed = row({ access: hashPassword("pass2") });
    expect(gate(changed, passFor(locked.id, access))?.status).toBe(401);
  });
});

describe("rowToShare", () => {
  it("says whether there is a password without sending it", () => {
    const share = rowToShare(row({ access: hashPassword("pass1") }), ["a"]);
    expect(share.hasPassword).toBe(true);
    expect(JSON.stringify(share)).not.toContain("salt");
    expect(share.picks).toEqual(["a"]);
    expect(rowToShare(row(), []).hasPassword).toBe(false);
  });
});
