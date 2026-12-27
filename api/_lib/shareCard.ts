import {
  defaultSiteSettings,
  type ResolvedSiteSettings,
  resolveSiteSettings,
  type SiteSettingsRow,
} from "../../config/siteSettings.js";
import { type SiteConfig, siteOrigin } from "../../config/sites.js";
import { getSql } from "./db.js";
import { PHOTO_COLUMNS, type PhotoRow, rowToDto } from "./photos.js";
import { brandShellCard } from "./shellBrand.js";
import { getSite } from "./site.js";

/**
 * What a page says about itself to a link preview or a search engine: its
 * title, a line of description, the picture for its card. Read from the
 * database for the pages that have one of their own (a photograph, a
 * published board, a brand guide, a content page), the site's own otherwise.
 *
 * Used by each page's generateMetadata, so the card is in the HTML every
 * visitor and every crawler receives.
 */

const PHOTO_PATH = /^\/photo\/([0-9a-fA-F-]{36})$/;
/** A published board, or one of its frames, or its presentation. */
const BOARD_PATH = /^\/board\/([^/]+)(?:\/([^/]+))?$/;
const EDGE_SLASHES = /^\/+|\/+$/g;
const DASHES = /-/g;

export interface ShareCard {
  /** Absolute canonical URL. Only set for sites that opt in. */
  canonical?: string;
  description: string;
  /**
   * The page's own heading, for the server-rendered copy crawlers read. Only
   * set on sites with `seo`, and not on the home page, which renders its own.
   */
  heading?: string;
  image?: string;
  /** JSON-LD, already stringified. */
  jsonLd?: string;
  title: string;
  url: string;
}

const photoMeta = (
  row: PhotoRow,
  settings: ResolvedSiteSettings,
  origin: string,
  site: SiteConfig
): ShareCard => {
  const photo = rowToDto(row);
  return {
    description: site.seo
      ? describePhoto(photo, settings)
      : photo.alt ||
        `${photo.title}, ${photo.categoryLabel} by ${settings.ownerName}.`,
    heading: site.seo ? photo.title : undefined,
    // The photograph is the card. Sized for the 1.91:1 slot most
    // platforms crop to, and routed through the optimizer.
    image: cardImage(origin, photo.url),
    jsonLd: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "ImageObject",
      contentUrl: photo.url,
      datePublished: photo.createdAt,
      description: photo.alt,
      name: photo.title,
      url: `${origin}/photo/${photo.id}`,
      ...(photo.width && photo.height
        ? { height: photo.height, width: photo.width }
        : {}),
      creator: {
        "@type": "Person",
        name: settings.ownerName,
        url: origin,
        ...(settings.instagramUrl ? { sameAs: [settings.instagramUrl] } : {}),
      },
    }),
    title: `${photo.title} — ${settings.name}`,
    url: `${origin}/photo/${photo.id}`,
  };
};

/**
 * A published board's card: its title, and its cover — or, with no cover
 * set, the picture nearest the top of the pile — as the image.
 *
 * A shared board link was unfurling as the site's own card, which for a
 * board of cover designs sent to a client is a link that says nothing about
 * what it opens. A frame link names the frame; a /present link says so.
 */
const boardMeta = async (
  sql: ReturnType<typeof getSql>,
  slug: string,
  rest: string | undefined,
  settings: ResolvedSiteSettings,
  origin: string
): Promise<ShareCard | null> => {
  const rows = (await sql`
    SELECT b.id, b.title, b.cover_url,
      (SELECT count(*) FROM board_items i WHERE i.board_id = b.id AND i.image_url IS NOT NULL) AS pictures,
      (SELECT i.image_url FROM board_items i WHERE i.board_id = b.id AND i.image_url IS NOT NULL
         ORDER BY i.z_index DESC LIMIT 1) AS top_url
    FROM boards b WHERE b.slug = ${slug} AND b.is_public = true LIMIT 1
  `) as {
    cover_url: string | null;
    id: string;
    pictures: number | string;
    title: string;
    top_url: string | null;
  }[];
  const [board] = rows;
  if (!board) {
    return null;
  }
  const count = Number(board.pictures) || 0;
  const whatFor = (): string => {
    if (rest === "present") {
      return "A presentation";
    }
    if (rest) {
      return `${rest.replace(DASHES, " ")} — a frame`;
    }
    return `A board of ${count} ${count === 1 ? "picture" : "pictures"}`;
  };
  const what = whatFor();
  const picture = board.cover_url ?? board.top_url;
  return {
    description: `${what} from ${settings.name}.`,
    image: picture ? cardImage(origin, picture) : undefined,
    title: `${board.title} — ${settings.name}`,
    url: `${origin}/board/${slug}${rest ? `/${rest}` : ""}`,
  };
};

/** A picture URL through the image optimizer, sized for a share card. */
const cardImage = (origin: string, url: string): string =>
  `${origin}/_vercel/image?url=${encodeURIComponent(url)}&w=1200&q=85`;

const DESCRIPTION_MAX = 160;
const SENTENCE_END = /(?<=[.!?])\s+/;
const WHITESPACE = /\s+/g;
const SENTENCE_STOP = /[.!?]$/;
const TRAILING_PUNCTUATION = /[\s,;:—-]+$/;

/** Plain text of the first paragraph with words in a ProseMirror document. */
const firstParagraph = (doc: unknown): string => {
  const textOf = (node: unknown): string => {
    if (!node || typeof node !== "object") {
      return "";
    }
    const { content, text } = node as { content?: unknown; text?: unknown };
    if (typeof text === "string") {
      return text;
    }
    return Array.isArray(content) ? content.map(textOf).join("") : "";
  };
  const blocks = (doc as { content?: unknown } | null)?.content;
  if (!Array.isArray(blocks)) {
    return "";
  }
  for (const block of blocks) {
    if ((block as { type?: unknown } | null)?.type !== "paragraph") {
      continue;
    }
    const text = textOf(block).replace(WHITESPACE, " ").trim();
    if (text) {
      return text;
    }
  }
  return "";
};

/**
 * A meta description from a page's own words: as many whole sentences of its
 * first paragraph as fit, or the first sentence cut at a word if none does.
 */
export const describeContent = (doc: unknown): string => {
  const text = firstParagraph(doc);
  if (text.length <= DESCRIPTION_MAX) {
    return text;
  }
  let out = "";
  for (const sentence of text.split(SENTENCE_END)) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length > DESCRIPTION_MAX) {
      break;
    }
    out = next;
  }
  if (out) {
    return out;
  }
  const cut = text.slice(0, DESCRIPTION_MAX - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(TRAILING_PUNCTUATION, "")}…`;
};

/**
 * A photograph's description on a site with `seo`: its title, its caption
 * when it has one beyond the title, and who made it.
 */
export const describePhoto = (
  photo: { alt: string; categoryLabel: string; title: string },
  settings: Pick<ResolvedSiteSettings, "name" | "ownerName">
): string => {
  const caption = photo.alt.trim();
  if (caption && caption.toLowerCase() !== photo.title.trim().toLowerCase()) {
    const stop = SENTENCE_STOP.test(caption) ? "" : ".";
    return `${photo.title}. ${caption}${stop} By ${settings.ownerName}.`;
  }
  return `${photo.title} (${photo.categoryLabel}) by ${settings.ownerName}. Browse more photography and design work at ${settings.name}.`;
};

const personJsonLd = (settings: ResolvedSiteSettings, origin: string): string =>
  JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Person",
    description: settings.tagline,
    name: settings.ownerName,
    url: origin,
    ...(settings.instagramUrl ? { sameAs: [settings.instagramUrl] } : {}),
  });

/** The newest photograph: the home card, and the fallback with `seo`. */
const sitePicture = async (
  sql: ReturnType<typeof getSql>,
  origin: string
): Promise<string | undefined> => {
  const rows = (await sql`
    SELECT ${sql.unsafe(PHOTO_COLUMNS)}
    FROM photos p INNER JOIN categories c ON c.id = p.category_id
    ORDER BY p.sort_order ASC, p.created_at ASC LIMIT 1
  `) as PhotoRow[];
  const [row] = rows;
  return row ? cardImage(origin, rowToDto(row).url) : undefined;
};

/**
 * A published content page's card: its title, and on a site with `seo` its
 * heading and a description from its own first paragraph.
 */
const pageMeta = async (
  sql: ReturnType<typeof getSql>,
  slug: string,
  meta: ShareCard,
  settings: ResolvedSiteSettings,
  origin: string,
  site: SiteConfig
): Promise<ShareCard> => {
  const rows = await sql`
    SELECT title, content FROM pages WHERE slug = ${slug} AND status = 'published' LIMIT 1
  `;
  const page = rows[0] as { content: unknown; title: string } | undefined;
  if (!page) {
    return meta;
  }
  const card: ShareCard = {
    ...meta,
    title: `${page.title} — ${settings.name}`,
    url: `${origin}/${slug}`,
  };
  if (site.seo) {
    card.heading = page.title;
    card.description = describeContent(page.content) || card.description;
  }
  return card;
};

/** The share card for a path on this site, never throwing. */
export const shareCardFor = async (
  path: string,
  requestOrigin: string
): Promise<{ card: ShareCard; siteKey: string }> => {
  const site = getSite();
  // A site with `seo` names the host it serves from, whichever host was asked.
  const origin = site.seo ? siteOrigin(site) : requestOrigin;
  const siteDescription = (s: ResolvedSiteSettings): string =>
    site.seo?.description ?? `${s.tagline} — ${s.ownerName}.`;
  let settings = defaultSiteSettings(site);
  let meta: ShareCard = {
    description: siteDescription(settings),
    title: settings.name,
    url: `${origin}${path}`,
  };

  try {
    const sql = getSql();

    const settingsRows =
      await sql`SELECT * FROM site_settings WHERE site_key = ${site.key} LIMIT 1`;
    settings = resolveSiteSettings(
      site,
      (settingsRows[0] as SiteSettingsRow | undefined) ?? null
    );
    meta.title = settings.name;
    meta.description = siteDescription(settings);

    const photoMatch = PHOTO_PATH.exec(path);
    const brandCard = await brandShellCard(sql, path, origin, settings.name);

    if (brandCard) {
      meta = { ...brandCard, url: `${origin}${path}` };
    } else if (photoMatch) {
      const rows = (await sql`
        SELECT ${sql.unsafe(PHOTO_COLUMNS)}
        FROM photos p INNER JOIN categories c ON c.id = p.category_id
        WHERE p.id = ${photoMatch[1]} LIMIT 1
      `) as PhotoRow[];

      const [row] = rows;
      if (row) {
        meta = photoMeta(row, settings, origin, site);
      }
    } else if (BOARD_PATH.test(path)) {
      const [, slug, rest] = BOARD_PATH.exec(path) as RegExpExecArray;
      meta = (await boardMeta(sql, slug, rest, settings, origin)) ?? meta;
    } else if (path === "/" || path === "") {
      // The site card uses the newest photograph, so it reflects current work.
      meta.image = await sitePicture(sql, origin);
      meta.jsonLd = personJsonLd(settings, origin);
    } else {
      const slug = path.replace(EDGE_SLASHES, "");
      meta = await pageMeta(sql, slug, meta, settings, origin, site);
    }

    // A page with no picture of its own shares the home card's, so its link
    // preview is not a bare line of text.
    if (site.seo && !meta.image) {
      meta.image = await sitePicture(sql, origin);
    }
  } catch (e) {
    // A metadata lookup must never take the page down; fall through to the
    // site-level defaults already in `meta`.
    console.error(e);
  }

  // Canonical is opt-in per site so the other two sites' output is unchanged.
  if (site.seo) {
    meta.canonical = meta.url;
  }
  return { card: meta, siteKey: site.key };
};
