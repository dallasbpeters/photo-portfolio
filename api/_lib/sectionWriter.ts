import type { VercelResponse } from "@vercel/node";
import type { BrandKitDoc } from "../../config/brandKit.js";
import { MAX_WORD_SLOTS, type WordSlot } from "../../config/sectionWords.js";
import { UUID_RE } from "./boardItemParse.js";
import { loadKit } from "./brandKitStore.js";
import { describeWithClaude } from "./claudeVision.js";
import type { getSql } from "./db.js";

/**
 * A section's words, written for its page (config/sectionWords.ts): Claude
 * is given the brand's guidelines, the page, the sections around this one
 * and the section's own words in order, and answers with the same number of
 * words in the same order. Layout and components stay as they are.
 */

export interface SectionWriteRequest {
  /** The sections after this one, a line each. */
  after: string[];
  /** The sections before this one, a line each. */
  before: string[];
  /** What kind of section it is, like "Pricing" or "FAQ". */
  design: string;
  /** Anything the person asked for this section, in their words. */
  note: string;
  page: { description: string; title: string };
  words: WordSlot[];
}

const clamp = (value: unknown, max: number): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

const lines = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [])
    .map((line) => clamp(line, 240))
    .filter(Boolean)
    .slice(0, 24);

export const readSectionRequest = (
  body: Record<string, unknown>
): SectionWriteRequest | null => {
  const page = (body.page ?? {}) as Record<string, unknown>;
  const words = (Array.isArray(body.words) ? body.words : [])
    .slice(0, MAX_WORD_SLOTS)
    .map((w) => {
      const raw = (w ?? {}) as Record<string, unknown>;
      return {
        role: clamp(raw.role, 80) || "text",
        text: typeof raw.text === "string" ? raw.text.slice(0, 2000) : "",
      };
    });
  if (words.length === 0) {
    return null;
  }
  return {
    after: lines(body.after),
    before: lines(body.before),
    design: clamp(body.design, 60),
    note: clamp(body.note, 600),
    page: {
      description: clamp(page.description, 400),
      title: clamp(page.title, 120),
    },
    words,
  };
};

const SYSTEM = `You write the words of one section of a website page, for the brand and the page it is on. Reply with JSON only, no prose, no code fences:
{"texts":["", ""]}
Rules:
- Reply with exactly as many texts as you are given, in the same order. Each text replaces the one at its number.
- Keep each text's role: a button stays a short action, a placeholder stays a hint, a heading stays short. Keep a similar length to the sample unless the role needs otherwise.
- Where a text has line breaks (a card's title, then its body), keep the same number of lines.
- Fit what the brand does, who it is for, and its voice. Fit this page, and say something the sections before and after do not already say.
- Never invent prices, numbers, names of people or companies, quotes, or claims the brand context does not give. Where a real one is needed, write a clear stand-in in square brackets, like [Client name] or [$ per month].
- A text whose role says it may stay empty may be left as "".
- No emoji and no exclamation marks unless the voice asks for them.`;

const brandContext = (doc: BrandKitDoc | null): string => {
  if (!doc) {
    return "Brand: no brand kit. Keep the words plain, specific and confident.";
  }
  const g = doc.guidelines;
  const parts = [
    g.positioning && `Positioning: ${g.positioning}`,
    g.story && `Story: ${g.story}`,
    g.audience && `Who it is for: ${g.audience}`,
    g.not && `What it is not: ${g.not}`,
    g.values.length > 0 &&
      `Values: ${g.values.map((v) => `${v.name} (${v.why})`).join("; ")}`,
    g.voice.length > 0 &&
      `Voice:\n${g.voice
        .slice(0, 6)
        .map((v) => `- ${v.principle}. Say: ${v.onBrand} Not: ${v.offBrand}`)
        .join("\n")}`,
    g.headlines.length > 0 &&
      `Headlines in the brand's voice:\n${g.headlines
        .slice(0, 5)
        .map((h) => `- ${h}`)
        .join("\n")}`,
    doc.voice && `Voice notes: ${doc.voice}`,
  ].filter((part): part is string => Boolean(part));
  return parts.length > 0
    ? `Brand:\n${parts.join("\n").slice(0, 6000)}`
    : "Brand: the kit has no guidelines yet. Keep the words plain, specific and confident.";
};

export const sectionPrompt = (
  doc: BrandKitDoc | null,
  req: SectionWriteRequest
): string =>
  [
    brandContext(doc),
    `Page: ${req.page.title || "(untitled)"}${req.page.description ? ` — ${req.page.description}` : ""}`,
    req.before.length > 0
      ? `Sections before this one:\n${req.before.map((l) => `- ${l}`).join("\n")}`
      : "This is the first section on the page.",
    req.after.length > 0
      ? `Sections after this one:\n${req.after.map((l) => `- ${l}`).join("\n")}`
      : "",
    `This section${req.design ? ` is a ${req.design} section` : ""}. Its texts now, to rewrite:`,
    req.words
      .map((w, i) => `${i + 1}. [${w.role}] ${JSON.stringify(w.text)}`)
      .join("\n"),
    req.note ? `What the person asked for: ${req.note}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

/** The texts out of a reply, or null when they don't line up. */
export const parseTexts = (text: string, count: number): string[] | null => {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) {
    return null;
  }
  try {
    const json = JSON.parse(text.slice(start, end + 1)) as { texts?: unknown };
    const texts = Array.isArray(json.texts) ? json.texts : [];
    if (texts.length !== count) {
      return null;
    }
    return texts.map((t) => (typeof t === "string" ? t.slice(0, 2000) : ""));
  } catch {
    return null;
  }
};

const MAX_REPLY_TOKENS = 3000;

export const writeSection = async (
  doc: BrandKitDoc | null,
  req: SectionWriteRequest
): Promise<string[]> => {
  const reply = await describeWithClaude(
    [],
    SYSTEM,
    sectionPrompt(doc, req),
    MAX_REPLY_TOKENS
  );
  const texts = parseTexts(reply, req.words.length);
  if (!texts) {
    throw new Error("The words came back in a shape the page can't use");
  }
  return texts;
};

/** POST /api/brand-kits {action: "section"}: the section's words, rewritten. */
export const handleSectionWords = async (
  sql: ReturnType<typeof getSql>,
  body: Record<string, unknown>,
  res: VercelResponse
) => {
  const request = readSectionRequest(body);
  if (!request) {
    return res.status(400).json({ error: "The section has no words to write" });
  }
  // A page with no brand kit is written plainly.
  const kitId = String(body.kitId ?? "");
  const kit = UUID_RE.test(kitId) ? await loadKit(sql, kitId) : null;
  try {
    const texts = await writeSection(kit?.resolvedDoc ?? null, request);
    return res.status(200).json({ texts });
  } catch (e) {
    console.error("[brand-kits] section", e);
    return res.status(502).json({
      error: e instanceof Error ? e.message : "Couldn't write the section",
    });
  }
};
