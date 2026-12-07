import "server-only";
import {
  FEED,
  type FeedKit,
  kitCss,
  kitFrom,
  kitLogos,
  type LogoRole,
} from "./kitCss";

/**
 * The kit as it is now. The feed is not public (DOCS_FEED_KEY), and is read
 * at most once a minute; the route in front of it is cached at the edge.
 */
const liveKit = async (fresh = false): Promise<FeedKit> => {
  const res = await fetch(FEED, {
    headers: { "x-docs-feed-key": process.env.DOCS_FEED_KEY ?? "" },
    // The stylesheet reads it fresh: its route is cached at the edge for a
    // minute already, and Next's own fetch cache kept a kit an hour old.
    ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: 60 } }),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    throw new Error(`The kit feed answered ${res.status}`);
  }
  return kitFrom(await res.json());
};

export const liveKitCss = async (): Promise<string> =>
  kitCss(await liveKit(true));

/** The kit's logos now, by job; empty when the kit can't be read. */
export const liveKitLogos = async (): Promise<
  Partial<Record<LogoRole, string>>
> => {
  try {
    return kitLogos(await liveKit());
  } catch {
    return {};
  }
};
