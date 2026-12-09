/**
 * A story in the morning brief, in one shape whatever sent it: the sample
 * file, Mitch's bot, or any JSON feed. `storyFrom` reads a feed's own field
 * names (title or headline, summary or description, and so on), so a new
 * source needs no change here, only its address (source.ts).
 */

export const PILES = [
  "Read deeply",
  "Your buyers saw this",
  "Use in your content",
  "Know this exists",
] as const;
export type Pile = (typeof PILES)[number];

/**
 * Who is making the claim, which is how far to trust it. A story nobody has
 * assessed has no trust at all (null, shown as "Not assessed"): nothing is
 * guessed, and a source's tier or name is never taken for it.
 */
export const TRUST = [
  "Independent lab",
  "Reporting",
  "Pre-print",
  "Vendor claim",
] as const;
export type Trust = (typeof TRUST)[number];

export interface StorySource {
  name: string;
  url: string | null;
}

export interface Story {
  /**
   * The briefing's editorial commentary: what the editor (a person, or the
   * intel agent) thinks of the story. Its paragraphs kept.
   */
  commentary?: string | null;
  /** A post the intel bot already wrote about this story, to start from. */
  draft?: string | null;
  id: string;
  image: string | null;
  /** From the person's own feeds, not the company's source. */
  mine?: boolean;
  /** The headline that ties the day's stories together. */
  pattern: boolean;
  /**
   * The Pattern of the Day's own words, when the story is the day's pattern
   * and its sender wrote them (the intel agent's `pattern_text`).
   */
  patternText?: string | null;
  pile: Pile | null;
  /** YYYY-MM-DD. */
  publishedAt: string;
  sources: StorySource[];
  summary: string;
  title: string;
  topic: string | null;
  /** Null: not assessed. */
  trust: Trust | null;
  /** The full text, when the source has one. */
  url: string | null;
}

const MAX_TITLE = 300;
const MAX_SUMMARY = 4000;
const TAGS = /<[^>]+>/g;
const SPACES = /\s+/g;
const NOT_SLUG = /[^a-z0-9]+/g;
const EDGE_DASHES = /^-|-$/g;
const DATE = /^\d{4}-\d{2}-\d{2}/;

type Raw = Record<string, unknown>;

export const isRecord = (value: unknown): value is Raw =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const ENTITY = /&(#\d{1,7}|#x[\da-f]{1,6}|[a-z]{2,8});/gi;
const NAMED: Record<string, string> = {
  amp: "&",
  apos: "'",
  gt: ">",
  hellip: "…",
  ldquo: "\u201C",
  lsquo: "\u2018",
  lt: "<",
  mdash: "—",
  nbsp: " ",
  ndash: "–",
  quot: '"',
  rdquo: "\u201D",
  rsquo: "\u2019",
};

const decodeOnce = (text: string) =>
  text.replace(ENTITY, (whole, code: string) => {
    if (code.startsWith("#")) {
      const n =
        code[1]?.toLowerCase() === "x"
          ? Number.parseInt(code.slice(2), 16)
          : Number.parseInt(code.slice(1), 10);
      return n > 0 && n <= 0x10_ff_ff ? String.fromCodePoint(n) : whole;
    }
    return NAMED[code.toLowerCase()] ?? whole;
  });

/**
 * Text with its HTML codes turned back into characters: "designer&#8217;s"
 * is "designer’s". Twice, for feeds that encode them twice (&amp;#8217;).
 */
export const decodeEntities = (text: string): string =>
  decodeOnce(decodeOnce(text));

/** The first of these fields that holds words. */
const words = (raw: Raw, keys: string[], max: number): string => {
  for (const key of keys) {
    const value = raw[key];
    if (typeof value === "string" && value.trim()) {
      return decodeEntities(value.replace(TAGS, " "))
        .replace(SPACES, " ")
        .trim()
        .slice(0, max);
    }
  }
  return "";
};

/** Only web addresses: anything else from a feed is dropped. */
const webUrl = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null;
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : null;
  } catch {
    return null;
  }
};

const slugOf = (title: string): string =>
  title
    .toLowerCase()
    .replace(NOT_SLUG, "-")
    .replace(EDGE_DASHES, "")
    .slice(0, 80);

const same = (a: string, b: string) =>
  a.toLowerCase().replace(SPACES, " ").trim() ===
  b.toLowerCase().replace(SPACES, " ").trim();

const pileOf = (value: unknown): Pile | null =>
  typeof value === "string"
    ? (PILES.find((pile) => same(pile, value)) ?? null)
    : null;

const trustOf = (value: unknown): Trust | null => {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  const found = TRUST.find((trust) => same(trust, value));
  if (found) {
    return found;
  }
  const lower = value.toLowerCase();
  if (lower.includes("vendor") || lower.includes("press release")) {
    return "Vendor claim";
  }
  if (
    lower.includes("preprint") ||
    lower.includes("pre-print") ||
    lower.includes("arxiv")
  ) {
    return "Pre-print";
  }
  if (lower.includes("lab")) {
    return "Independent lab";
  }
  return lower.includes("report") || lower.includes("news")
    ? "Reporting"
    : null;
};

/** The topic from a sender's domain ids, when it names no topic. */
const domainsOf = (value: unknown): string | null => {
  const ids = (Array.isArray(value) ? value : [])
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim())
    .slice(0, 3);
  return ids.length ? ids.join(", ").slice(0, 80) : null;
};

const sourcesOf = (value: unknown): StorySource[] =>
  (Array.isArray(value) ? value : [])
    .map((entry): StorySource | null => {
      if (typeof entry === "string") {
        const url = webUrl(entry);
        return { name: url ? new URL(url).hostname : entry, url };
      }
      if (!isRecord(entry)) {
        return null;
      }
      const url = webUrl(entry.url ?? entry.link);
      const name =
        words(entry, ["name", "title", "publisher"], 120) ||
        (url ? new URL(url).hostname : "");
      return name ? { name, url } : null;
    })
    .filter((s): s is StorySource => s !== null)
    .slice(0, 12);

const dateOf = (raw: Raw): string => {
  for (const key of ["publishedAt", "date", "published", "createdAt", "ts"]) {
    const value = raw[key];
    if (typeof value === "string" && DATE.test(value)) {
      return value.slice(0, 10);
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      // Slack's ts and Unix times are in seconds.
      const ms = value < 1e12 ? value * 1000 : value;
      return new Date(ms).toISOString().slice(0, 10);
    }
  }
  return new Date().toISOString().slice(0, 10);
};

const MAX_DRAFT = 6000;
const CRLF = /\r\n?/g;
const BLANK_LINES = /\n{3,}/g;

/** The first of these fields holding text, its paragraphs kept. */
const paragraphs = (raw: Raw, keys: string[], max: number): string | null => {
  for (const key of keys) {
    const value = raw[key];
    if (typeof value === "string" && value.trim()) {
      return decodeEntities(
        value.replace(CRLF, "\n").replace(TAGS, "").replace(BLANK_LINES, "\n\n")
      )
        .trim()
        .slice(0, max);
    }
  }
  return null;
};

/** A written post, its paragraphs kept (unlike `words`, which flattens). */
const draftOf = (raw: Raw): string | null =>
  paragraphs(raw, ["draft", "post", "linkedin_post"], MAX_DRAFT);

const MAX_COMMENTARY = 4000;

/** The briefing's editorial commentary. */
const commentaryOf = (raw: Raw): string | null =>
  paragraphs(
    raw,
    ["commentary", "editorial_commentary", "editorial", "comment"],
    MAX_COMMENTARY
  );

/** One story from whatever a feed sent, or null when it has no title. */
export const storyFrom = (raw: unknown): Story | null => {
  if (!isRecord(raw)) {
    return null;
  }
  const patternText = words(raw, ["pattern_text", "patternText"], MAX_TITLE);
  // A pattern sent on its own carries only its words: they are its title.
  const title =
    words(raw, ["title", "headline", "name"], MAX_TITLE) || patternText;
  if (!title) {
    return null;
  }
  const id =
    (typeof raw.id === "string" || typeof raw.id === "number"
      ? String(raw.id)
      : "") || slugOf(title);
  const draft = draftOf(raw);
  const commentary = commentaryOf(raw);
  return {
    ...(commentary ? { commentary } : {}),
    ...(draft ? { draft } : {}),
    id,
    image: webUrl(raw.image ?? raw.imageUrl ?? raw.thumbnail),
    pattern:
      raw.pattern === true ||
      same(String(raw.kind ?? ""), "pattern") ||
      Boolean(patternText),
    ...(patternText ? { patternText } : {}),
    pile: pileOf(raw.pile ?? raw.bucket),
    publishedAt: dateOf(raw),
    sources: sourcesOf(
      raw.sources ??
        raw.links ??
        // The intel bot's articles name one source, by source_name.
        (typeof raw.source_name === "string"
          ? [{ name: raw.source_name, url: raw.url }]
          : undefined)
    ),
    summary: words(
      raw,
      ["summary", "description", "take", "body", "text"],
      MAX_SUMMARY
    ),
    title,
    topic:
      words(raw, ["topic", "category", "section"], 80) ||
      domainsOf(raw.domain_ids ?? raw.domainIds),
    // Only a trust the sender states: never the source's name or tier.
    trust: trustOf(raw.trust ?? raw.stamp ?? raw.sourceType),
    url: webUrl(raw.url ?? raw.link ?? raw.fullText),
  };
};

/** Every story a feed sent: a list, or a list under stories, items or data. */
export const storiesFrom = (body: unknown): Story[] => {
  const wrapped = isRecord(body)
    ? (body.stories ?? body.items ?? body.data)
    : undefined;
  const list = Array.isArray(body) ? body : wrapped;
  const seen = new Set<string>();
  const out: Story[] = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const story = storyFrom(raw);
    if (story && !seen.has(story.id)) {
      seen.add(story.id);
      out.push(story);
    }
  }
  return out;
};
