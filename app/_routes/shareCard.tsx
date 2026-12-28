import type { Metadata } from "next";
import { headers } from "next/headers";
import { cache } from "react";

/** The fields of api/_lib/shareCard.ts's ShareCard that a page uses. */
interface ShareCard {
  canonical?: string;
  description: string;
  heading?: string;
  image?: string;
  jsonLd?: string;
  title: string;
  url: string;
}

const CARD_TIMEOUT_MS = 3000;
/** Five minutes, as the endpoint itself is cached. */
const CARD_REVALIDATE_SECONDS = 300;

/** This request's origin: the card links back to the address it was read on. */
const requestOrigin = async (): Promise<string> => {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost";
  const local = host.startsWith("localhost") || host.startsWith("127.");
  const protocol = list.get("x-forwarded-proto") ?? (local ? "http" : "https");
  return `${protocol}://${host}`;
};

/**
 * One lookup per request, shared by the metadata and the page. Null when the
 * card cannot be had: the page then keeps the site's own title, which is
 * better than holding it back.
 */
const cardFor = cache(
  async (
    path: string
  ): Promise<{ card: ShareCard; siteKey: string } | null> => {
    try {
      const url = new URL("/api/share-card", await requestOrigin());
      url.searchParams.set("path", path);
      const res = await fetch(url, {
        next: { revalidate: CARD_REVALIDATE_SECONDS },
        signal: AbortSignal.timeout(CARD_TIMEOUT_MS),
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  }
);

/** A page's title, description and share card, for its generateMetadata. */
export const shareMetadata = async (path: string): Promise<Metadata> => {
  const found = await cardFor(path);
  if (!found) {
    return {};
  }
  const { card, siteKey } = found;
  const images = card.image ? [card.image] : undefined;
  // The home card carries the newest photograph, which would make it an
  // "article". A portfolio home is a website. dallas-images only: the other two
  // sites keep their current output.
  const isDallasHome = siteKey === "dallas-images" && path === "/";
  return {
    alternates: card.canonical ? { canonical: card.canonical } : undefined,
    description: card.description,
    openGraph: {
      description: card.description,
      images,
      title: card.title,
      type: card.image && !isDallasHome ? "article" : "website",
      url: card.url,
    },
    title: { absolute: card.title },
    twitter: {
      card: card.image ? "summary_large_image" : "summary",
      description: card.description,
      images,
      title: card.title,
    },
  };
};

/** JSON in a script tag, with "<" escaped so it cannot close the tag. */
const safeJson = (json: string): string => json.replaceAll("<", "\\u003c");

/**
 * What a page carries in its body for search engines: its JSON-LD, and on
 * dallas-images a heading and a line for crawlers that run no JavaScript.
 *
 * The heading is the page's own (the photo or page title, as the page itself
 * draws it), and is left out on the home page, whose wordmark is already a
 * server-rendered <h1>. Kept inside <noscript> because the page draws the
 * same <h1> once its script runs; outside it there would be two.
 */
export async function ShareCardBody({ path }: { path: string }) {
  const found = await cardFor(path);
  if (!found) {
    return null;
  }
  const { card, siteKey } = found;
  return (
    <>
      {card.jsonLd ? (
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON.stringify output, with "<" escaped by safeJson.
          dangerouslySetInnerHTML={{ __html: safeJson(card.jsonLd) }}
          type="application/ld+json"
        />
      ) : null}
      {siteKey === "dallas-images" ? (
        <noscript>
          {card.heading ? <h1>{card.heading}</h1> : null}
          <p>{card.description}</p>
        </noscript>
      ) : null}
    </>
  );
}
