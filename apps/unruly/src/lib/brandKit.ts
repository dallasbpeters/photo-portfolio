import "server-only";
import { FEED, kitCss, kitFrom } from "./kitCss";

/**
 * The kit as it is now. The feed is not public (DOCS_FEED_KEY), and is read
 * at most once a minute; the route in front of it is cached at the edge.
 */
export const liveKitCss = async (): Promise<string> => {
  const res = await fetch(FEED, {
    headers: { "x-docs-feed-key": process.env.DOCS_FEED_KEY ?? "" },
    next: { revalidate: 60 },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    throw new Error(`The kit feed answered ${res.status}`);
  }
  return kitCss(kitFrom(await res.json()));
};
