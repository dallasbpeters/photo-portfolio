/**
 * clean-review-wording.ts - take "we recommend" and the trailing law citations
 * ("(… Hick's Law)") out of ONE review's notes, in the house wording the audit
 * now writes (config/auditWording.ts).
 *
 *   SITE=<site> pnpm tsx scripts/clean-review-wording.ts --review <slug> [--apply]
 *
 * Without --apply it prints each note it would change, before and after, and
 * writes nothing. With --apply it first saves the review's whole doc to
 * backups/review-<slug>-<time>.json, then writes the cleaned doc. Only pin
 * titles and bodies change; nothing else in the review is touched.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { plainAuditText } from "../config/auditWording.js";
import { loadEnv } from "./loadEnv.js";

const arg = (f: string): string | undefined => {
  const i = process.argv.indexOf(f);
  return i === -1 ? undefined : process.argv[i + 1];
};

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

const NEEDS_CLEANING =
  /\([^()]*\b(?:law|laws|principle|effect|rule|razor|theorem|heuristic|bias|gestalt)\b[^()]*\)|\bwe (?:would )?(?:strongly )?(?:recommend|suggest)\b/i;
const LEAD = /^\s*/;
const TRAIL = /\s*$/;

/**
 * One run of text, cleaned. A text node can sit mid-sentence between bold or
 * linked runs, so it keeps its own spaces and its first letter's case.
 */
const cleanRun = (value: string): string => {
  if (!NEEDS_CLEANING.test(value)) {
    return value;
  }
  const cleaned = plainAuditText(value);
  const lead = LEAD.exec(value)?.[0] ?? "";
  const trail = TRAIL.exec(value)?.[0] ?? "";
  const first = value.trimStart().charAt(0);
  const body =
    first && first === first.toLowerCase()
      ? cleaned.charAt(0).toLowerCase() + cleaned.slice(1)
      : cleaned;
  return `${lead}${body}${trail}`;
};

/** Every text run in a rich-text body (an editor doc), cleaned. */
const cleanRich = (value: Json): Json => {
  if (Array.isArray(value)) {
    return value.map(cleanRich);
  }
  if (!value || typeof value !== "object") {
    return value;
  }
  const out: { [k: string]: Json } = {};
  for (const [k, v] of Object.entries(value)) {
    if (k === "text" && typeof v === "string") {
      out[k] = cleanRun(v);
    } else {
      out[k] = typeof v === "object" ? cleanRich(v) : v;
    }
  }
  return out;
};

/** A note's body: plain text, an editor doc, or one saved as a JSON string. */
const cleanBody = (body: Json): Json => {
  if (typeof body !== "string") {
    return cleanRich(body);
  }
  try {
    const parsed = JSON.parse(body) as Json;
    if (parsed && typeof parsed === "object") {
      return JSON.stringify(cleanRich(parsed));
    }
  } catch {
    // Plain text.
  }
  return plainAuditText(body);
};

const main = async (): Promise<void> => {
  loadEnv();
  const slug = arg("--review");
  const apply = process.argv.includes("--apply");
  if (!slug) {
    throw new Error("--review <slug> is required");
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is required");
  }
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  try {
    const found = await db.query<{ doc: { screens?: Json[] }; id: string }>(
      "SELECT id, doc FROM reviews WHERE slug = $1",
      [slug]
    );
    const [row] = found.rows;
    if (!row) {
      throw new Error(`No review with slug ${slug}`);
    }
    let changed = 0;
    const screens = (row.doc.screens ?? []).map((screen) => {
      const s = screen as { pins?: { body: Json; title: string }[] };
      return {
        ...s,
        pins: (s.pins ?? []).map((pin) => {
          const next = {
            ...pin,
            body: cleanBody(pin.body),
            title: plainAuditText(pin.title ?? ""),
          };
          if (JSON.stringify(next) !== JSON.stringify(pin)) {
            changed += 1;
            console.log(`\n- ${pin.title}\n+ ${next.title}`);
          }
          return next;
        }),
      };
    });
    console.log(`\n${changed} note(s) to clean in ${slug}.`);
    if (!(apply && changed)) {
      console.log(apply ? "Nothing to write." : "Dry run: nothing written.");
      return;
    }
    const dir = join(process.cwd(), "backups");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `review-${slug}-${Date.now()}.json`);
    writeFileSync(file, JSON.stringify(row.doc, null, 2));
    console.log(`Backed up to ${file}`);
    await db.query(
      "UPDATE reviews SET doc = $1::jsonb, updated_at = now() WHERE id = $2",
      [JSON.stringify({ ...row.doc, screens }), row.id]
    );
    console.log("Written.");
  } finally {
    await db.end();
  }
};

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
