// Read-only export of the 'pretext' review. SELECT only.
import { writeFileSync } from "node:fs";
import pg from "pg";
import { richTextPlainText } from "../config/proposal.js";
import { numberPins, PIN_LABELS, sanitizeReviewDoc } from "../config/review.js";
import { decisionsOf } from "../config/reviewDecision.js";
import { feedbackOf } from "../config/reviewFeedback.js";

const ID = "8aead344-8338-4603-874a-c7328c8a704f";
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rows } = await client.query(
  "SELECT id, slug, title, status, doc, updated_at FROM reviews WHERE slug = 'pretext' AND id = $1",
  [ID]
);
await client.end();
if (rows.length !== 1) {
  throw new Error(`expected 1 row, got ${rows.length}`);
}
const [row] = rows;
const doc = sanitizeReviewDoc(row.doc);
const decisions = decisionsOf(row.doc);
const feedback = feedbackOf(row.doc);
const screens = doc.screens.map((s) => ({ id: s.id, title: s.title }));
const screenTitle = new Map(doc.screens.map((s) => [s.id, s.title]));
const numbered = numberPins(doc);
const pinIds = new Set(numbered.map((p) => p.pin.id));
const strip = (f: (typeof feedback)[number]) => ({
  author: f.author,
  body: f.body,
  createdAt: f.createdAt,
  hasMarks: f.marks.length > 0,
  id: f.id,
  pinId: f.pinId,
  resolved: f.resolved,
  screen: screenTitle.get(f.screenId) ?? "",
  screenId: f.screenId,
});
const notes = numbered.map(({ n, pin, screen }) => ({
  comments: feedback.filter((f) => f.pinId === pin.id).map(strip),
  decision: decisions[pin.id] ?? null,
  kind: PIN_LABELS[pin.kind],
  note: richTextPlainText(pin.body).trim(),
  number: n,
  pinId: pin.id,
  screen: screen.title,
  screenId: screen.id,
  title: pin.title,
  wcag: pin.wcag?.criteria ?? [],
}));
const unattached = feedback.filter((f) => !pinIds.has(f.pinId)).map(strip);
const orphanDecisions = Object.keys(decisions).filter((k) => !pinIds.has(k));
const out = {
  commentsNotOnANote: unattached,
  decisionsForMissingNotes: Object.fromEntries(
    orphanDecisions.map((k) => [k, decisions[k]])
  ),
  exportedAt: new Date().toISOString(),
  notes,
  rawDecisions: decisions,
  review: {
    id: row.id,
    slug: row.slug,
    status: row.status,
    title: row.title,
    updatedAt: row.updated_at,
  },
  screens,
};
writeFileSync(
  new URL("./pretext-review.json", import.meta.url),
  JSON.stringify(out, null, 2)
);

// summary.md
const count = (s: string | null) =>
  notes.filter((n) => (n.decision?.status ?? null) === s).length;
const VIN_PATTERN = /vin/i;
const isVin = (a: string) => VIN_PATTERN.test(a);
const vin = feedback
  .filter((f) => isVin(f.author))
  .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
const numOf = new Map(notes.map((n) => [n.pinId, n.number]));
const authors = [...new Set(feedback.map((f) => f.author))];
let md = `# Pretext review — export summary\n\nReview: ${row.title} (slug \`pretext\`, ${row.status}). Exported ${out.exportedAt}.\n\n`;
md += `Screens: ${screens.length}. Numbered notes: ${notes.length}. Comments: ${feedback.length} (authors: ${authors.join(", ") || "none"}).\n\n`;
md += `## Decisions\n\n| Status | Count |\n|---|---|\n| Accepted | ${count("accepted")} |\n| Not doing | ${count("not-doing")} |\n| Undecided | ${count(null)} |\n`;
if (orphanDecisions.length) {
  md += `\n${orphanDecisions.length} decision(s) point at note ids no longer in the review.\n`;
}
const deciders = [...new Set(Object.values(decisions).map((d) => d.by))];
md += `\nDecided by: ${deciders.join(", ") || "nobody"}.\n\n`;
md += `## Every comment by Vin (newest first) — ${vin.length}\n\n`;
for (const f of vin) {
  const n = numOf.get(f.pinId);
  md += `- **${f.createdAt}** · ${f.author} · ${n ? `note ${n}` : "not on a note"}${f.screenId ? ` · screen "${screenTitle.get(f.screenId) ?? f.screenId}"` : ""}${f.resolved ? " · resolved" : ""}\n\n  ${f.body.replace(/\n/g, "\n  ")}\n\n`;
}
md += "## Notes 12, 59, 61, 180\n\n";
for (const k of [12, 59, 61, 180]) {
  const n = notes.find((x) => x.number === k);
  if (!n) {
    md += `### Note ${k}\n\nNo note with this number (review has ${notes.length}).\n\n`;
    continue;
  }
  md += `### Note ${k} — ${n.title} (${n.kind})\n\nScreen: ${n.screen}. Pin id \`${n.pinId}\`. Decision: ${n.decision ? `${n.decision.status} by ${n.decision.by} at ${n.decision.at}` : "undecided"}.\n\n`;
  md += `${n.note || "(no note text)"}\n\n`;
  const vc = n.comments.filter((c) => isVin(c.author));
  md += vc.length
    ? `**Vin's comments:**\n\n${vc.map((c) => `- ${c.createdAt}${c.resolved ? " (resolved)" : ""}: ${c.body.replace(/\n/g, "\n  ")}`).join("\n")}\n\n`
    : "Vin has no comments on this note.\n\n";
  const others = n.comments.filter((c) => !isVin(c.author));
  if (others.length) {
    md += `Other comments:\n\n${others.map((c) => `- ${c.author}, ${c.createdAt}: ${c.body.replace(/\n/g, "\n  ")}`).join("\n")}\n\n`;
  }
}
writeFileSync(new URL("./summary.md", import.meta.url), md);
console.log(
  JSON.stringify({
    accepted: count("accepted"),
    authors,
    comments: feedback.length,
    notDoing: count("not-doing"),
    notes: notes.length,
    orphanDecisions: orphanDecisions.length,
    screens: screens.length,
    unattached: unattached.length,
    undecided: count(null),
    vin: vin.length,
  })
);
