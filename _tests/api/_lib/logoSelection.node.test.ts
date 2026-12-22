import { describe, expect, it } from "vitest";
import type { getSql } from "../../../api/_lib/db.js";
import {
  addLogoComment,
  listLogoSelection,
  saveLogoFeedback,
  saveLogoOptions,
} from "../../../api/_lib/logoSelection.js";
import { replaceLogoUrl } from "../../../api/_lib/replaceLogoUrl.js";

/**
 * Logo selection: the studio offers some of a kit's logos, and a client it
 * is shared with selects, rates and comments on them. The SQL itself is not
 * run here; what is checked is which statements are sent, and with what.
 */

type Sql = ReturnType<typeof getSql>;

const KIT = "11111111-1111-4111-8111-111111111111";
const OPTION = "22222222-2222-4222-8222-222222222222";
const MEMBER = {
  email: "vin.diesel@example.com",
  role: "member",
  userId: "u1",
};
const ADMIN = { ...MEMBER, role: "admin" };
const ACTIVE_OPTION =
  /FROM brand_kit_logo_options\s+WHERE id = \?::uuid AND kit_id = \?::uuid AND active/;
const FEEDBACK_INSERT = /INSERT INTO brand_kit_logo_feedback/;
const OPTION_INSERT = /INSERT INTO brand_kit_logo_options/;
const DEACTIVATE = /UPDATE brand_kit_logo_options\s+SET active = false/;
const OPTION_LIST = /FROM brand_kit_logo_options o/;
const COMMENT_LIST = /FROM brand_kit_comments c/;
const COMMENT_INSERT = /INSERT INTO brand_kit_comments/;
const KIT_NAME = /SELECT name FROM brand_kits/;
const OPTION_URL_UPDATE = /UPDATE brand_kit_logo_options o SET logo_url/;

interface Ran {
  text: string;
  values: unknown[];
}

/** A database that answers by the words in each query, and keeps them. */
const fakeSql = (answers: [RegExp, unknown[]][] = []) => {
  const ran: Ran[] = [];
  let transactions = 0;
  const tag = (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join("?");
    ran.push({ text, values });
    const found = answers.find(([pattern]) => pattern.test(text));
    return Promise.resolve(found ? found[1] : []);
  };
  const sql = Object.assign(tag, {
    transaction: (queries: Promise<unknown>[]) => {
      transactions += 1;
      return Promise.all(queries);
    },
  }) as unknown as Sql;
  return {
    ran,
    sent: (pattern: RegExp) => ran.filter((q) => pattern.test(q.text)),
    sql,
    transactions: () => transactions,
  };
};

const open = (): [RegExp, unknown[]][] => [[ACTIVE_OPTION, [{ id: OPTION }]]];

describe("a client's answer about a logo", () => {
  it("refuses an option id that is not one", async () => {
    const db = fakeSql();
    const out = await saveLogoFeedback(db.sql, KIT, MEMBER, {
      optionId: "nope",
      selected: true,
    });
    expect(out.status).toBe(400);
    expect(db.ran).toHaveLength(0);
  });

  it("refuses an option that is off, or another kit's", async () => {
    const db = fakeSql();
    const out = await saveLogoFeedback(db.sql, KIT, MEMBER, {
      optionId: OPTION,
      selected: true,
    });
    expect(out.status).toBe(404);
    expect(db.sent(ACTIVE_OPTION)[0].values).toEqual([OPTION, KIT]);
    expect(db.sent(FEEDBACK_INSERT)).toHaveLength(0);
  });

  it("lets only a client answer, not the studio previewing", async () => {
    const db = fakeSql(open());
    const feedback = await saveLogoFeedback(db.sql, KIT, ADMIN, {
      optionId: OPTION,
      selected: true,
    });
    const comment = await addLogoComment(db.sql, KIT, ADMIN, {
      body: "Hi",
      optionId: OPTION,
    });
    expect([feedback.status, comment.status]).toEqual([403, 403]);
    expect(db.sent(FEEDBACK_INSERT)).toHaveLength(0);
    expect(db.sent(COMMENT_INSERT)).toHaveLength(0);
  });

  it.each([0, 6, 2.5, "3"])("refuses a rating of %s", async (rating) => {
    const db = fakeSql(open());
    const out = await saveLogoFeedback(db.sql, KIT, MEMBER, {
      optionId: OPTION,
      rating,
    });
    expect(out.status).toBe(400);
    expect(db.sent(FEEDBACK_INSERT)).toHaveLength(0);
  });

  it("refuses a selection that is not yes or no, and an empty answer", async () => {
    const db = fakeSql(open());
    const wrong = await saveLogoFeedback(db.sql, KIT, MEMBER, {
      optionId: OPTION,
      selected: "true",
    });
    const empty = await saveLogoFeedback(db.sql, KIT, MEMBER, {
      optionId: OPTION,
    });
    expect([wrong.status, empty.status]).toEqual([400, 400]);
    expect(db.sent(FEEDBACK_INSERT)).toHaveLength(0);
  });

  it("changes only the rating when only a rating is sent", async () => {
    const db = fakeSql(open());
    const out = await saveLogoFeedback(db.sql, KIT, MEMBER, {
      optionId: OPTION,
      rating: 4,
    });
    expect(out).toEqual({ body: { ok: true }, status: 200 });
    // option, user, selected, rating, "selected was sent", "rating was sent"
    expect(db.sent(FEEDBACK_INSERT)[0].values).toEqual([
      OPTION,
      "u1",
      false,
      4,
      false,
      true,
    ]);
  });

  it("changes only the selection when only a selection is sent", async () => {
    const db = fakeSql(open());
    await saveLogoFeedback(db.sql, KIT, MEMBER, {
      optionId: OPTION,
      selected: true,
    });
    expect(db.sent(FEEDBACK_INSERT)[0].values).toEqual([
      OPTION,
      "u1",
      true,
      null,
      true,
      false,
    ]);
  });

  it("files a comment under the option, signed by the client", async () => {
    const db = fakeSql([
      ...open(),
      [KIT_NAME, [{ name: "Acme" }]],
      [COMMENT_INSERT, [{ id: "c1" }]],
    ]);
    const blank = await addLogoComment(db.sql, KIT, MEMBER, {
      body: "   ",
      optionId: OPTION,
    });
    expect(blank.status).toBe(400);
    const out = await addLogoComment(db.sql, KIT, MEMBER, {
      body: "  Warmer red?  ",
      optionId: OPTION,
    });
    expect(out.status).toBe(201);
    expect(db.sent(COMMENT_INSERT)[0].values).toEqual([
      KIT,
      "Logo selection",
      OPTION,
      "Vin Diesel",
      "Warmer red?",
      // Kept, so the thread is shown to this client alone.
      "u1",
    ]);
  });
});

describe("the logos the studio offers", () => {
  const logos = [
    { label: "Primary", url: "https://b/a.svg" },
    { label: "Mark", url: "https://b/b.svg" },
  ];

  it("refuses a list that is not one, and a logo not in the kit", async () => {
    const db = fakeSql();
    const notList = await saveLogoOptions(db.sql, KIT, "x", logos);
    const stranger = await saveLogoOptions(
      db.sql,
      KIT,
      [{ url: "https://b/a.svg" }, { url: "https://b/zzz.svg" }],
      logos
    );
    expect([notList.status, stranger.status]).toEqual([400, 400]);
    // Nothing was switched off on the way to refusing.
    expect(db.ran).toHaveLength(0);
  });

  it("switches the rest off and the chosen on, in one transaction", async () => {
    const db = fakeSql();
    const out = await saveLogoOptions(
      db.sql,
      KIT,
      [
        { url: "https://b/b.svg" },
        { url: "https://b/a.svg" },
        { url: "https://b/b.svg" },
        { nope: true },
        null,
      ],
      logos
    );
    expect(out.status).toBe(200);
    expect(db.transactions()).toBe(1);
    expect(db.sent(DEACTIVATE)).toHaveLength(1);
    // Once each, in the order given, named by the kit and not by the caller.
    expect(db.sent(OPTION_INSERT).map((q) => q.values)).toEqual([
      [KIT, "https://b/b.svg", "Mark", 0],
      [KIT, "https://b/a.svg", "Primary", 1],
    ]);
  });

  it("switches every option off for an empty list", async () => {
    const db = fakeSql();
    await saveLogoOptions(db.sql, KIT, [], logos);
    expect(db.sent(DEACTIVATE)).toHaveLength(1);
    expect(db.sent(OPTION_INSERT)).toHaveLength(0);
  });
});

describe("the options as they are listed", () => {
  const row = {
    active: true,
    id: OPTION,
    label: "Primary",
    logo_url: "https://b/a.svg",
    my_rating: null,
    my_selected: null,
    rating_average: "3.5",
    rating_count: "2",
    selection_count: "1",
    sort_order: 0,
  };
  const gone = { ...row, id: "gone", logo_url: "https://b/old.svg" };

  it("gives the studio the totals, as numbers", async () => {
    const db = fakeSql([[OPTION_LIST, [row]]]);
    const out = await listLogoSelection(db.sql, KIT, "u1", {
      includeInactive: true,
      totals: true,
    });
    expect(out.options[0]).toMatchObject({
      rating: null,
      ratingAverage: 3.5,
      ratingCount: 2,
      selected: false,
      selectionCount: 1,
      url: "https://b/a.svg",
    });
    expect(db.sent(OPTION_LIST)[0].values).toEqual(["u1", KIT, true]);
  });

  it("keeps other clients' answers from a client", async () => {
    const db = fakeSql([[OPTION_LIST, [{ ...row, my_rating: 4 }]]]);
    const out = await listLogoSelection(db.sql, KIT, "u1", {
      includeInactive: false,
      totals: false,
    });
    expect(out.options[0]).toMatchObject({
      rating: 4,
      ratingAverage: null,
      ratingCount: 0,
      selectionCount: 0,
    });
  });

  it("leaves out an option whose logo has left the kit", async () => {
    const db = fakeSql([[OPTION_LIST, [row, gone]]]);
    const out = await listLogoSelection(db.sql, KIT, "u1", {
      includeInactive: false,
      liveUrls: ["https://b/a.svg"],
      totals: false,
    });
    expect(out.options.map((option) => option.id)).toEqual([OPTION]);
    // Only the threads this client started: asked for by their own id.
    expect(db.sent(COMMENT_LIST)[0].values).toEqual([
      KIT,
      "Logo selection",
      // false: the options' own anchors, not every comment in the section.
      false,
      [OPTION],
      "u1",
      "u1",
    ]);
  });

  it("gives the studio every client's comments", async () => {
    const db = fakeSql([[OPTION_LIST, [row]]]);
    await listLogoSelection(db.sql, KIT, "u1", {
      includeInactive: true,
      totals: true,
    });
    expect(db.sent(COMMENT_LIST)[0].values).toEqual([
      KIT,
      "Logo selection",
      // false: the options' own anchors, not every comment in the section.
      false,
      [OPTION],
      null,
      null,
    ]);
    expect(db.sent(COMMENT_LIST)[0].text).toContain(
      "COALESCE(asked.user_id, c.user_id) = ?::uuid"
    );
  });

  it("asks for no comments when there are no options", async () => {
    const db = fakeSql();
    const out = await listLogoSelection(db.sql, KIT, "u1", {
      includeInactive: false,
      totals: false,
    });
    expect(out).toEqual({ comments: [], options: [] });
    expect(db.sent(COMMENT_LIST)).toHaveLength(0);
  });
});

describe("a logo given a new file", () => {
  it("moves the option to the new file with the rest of the brand", async () => {
    const db = fakeSql([[OPTION_URL_UPDATE, [{ id: OPTION }]]]);
    const from = "https://abc.public.blob.vercel-storage.com/a.svg";
    const to = "https://abc.public.blob.vercel-storage.com/b.svg";
    const counts = await replaceLogoUrl(db.sql, from, to);
    expect(counts.logoOptions).toBe(1);
    expect(db.sent(OPTION_URL_UPDATE)[0].values).toEqual([to, from, to]);
  });
});
