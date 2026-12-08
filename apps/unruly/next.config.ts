import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

// This app's own folder is its whole world. Next otherwise reads the repo
// as the project, and builds the photo sites' middleware.ts into this app.
const here = dirname(fileURLToPath(import.meta.url));

// PostHog is proxied through /ingest to the region in NEXT_PUBLIC_POSTHOG_HOST
// (us.i.posthog.com or eu.i.posthog.com) so ad blockers don't drop events.
const posthogApiHost = new URL(
  process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com"
).hostname;
const posthogAssetHost = posthogApiHost.replace(
  ".i.posthog.com",
  "-assets.i.posthog.com"
);

const config: NextConfig = {
  headers: async () => [
    {
      headers: [
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
        { key: "Referrer-Policy", value: "no-referrer" },
        // Shown in its brand guide on dallaspeters.com (the Website
        // section), as Pretext is; framed nowhere else.
        {
          key: "Content-Security-Policy",
          value:
            "frame-ancestors 'self' https://dallaspeters.com https://*.dallaspeters.com http://localhost:*",
        },
      ],
      source: "/(.*)",
    },
  ],
  images: {
    remotePatterns: [
      { hostname: "*.public.blob.vercel-storage.com", protocol: "https" },
    ],
  },
  outputFileTracingRoot: here,
  rewrites: async () => [
    {
      destination: `https://${posthogAssetHost}/static/:path*`,
      source: "/ingest/static/:path*",
    },
    {
      destination: `https://${posthogAssetHost}/array/:path*`,
      source: "/ingest/array/:path*",
    },
    {
      destination: `https://${posthogApiHost}/:path*`,
      source: "/ingest/:path*",
    },
  ],
  // Required to support PostHog's trailing-slash API requests
  skipTrailingSlashRedirect: true,
  turbopack: { root: here },
};

export default config;
