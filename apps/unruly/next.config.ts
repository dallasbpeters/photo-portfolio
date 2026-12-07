import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

// This app's own folder is its whole world. Next otherwise reads the repo
// as the project, and builds the photo sites' middleware.ts into this app.
const here = dirname(fileURLToPath(import.meta.url));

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
  turbopack: { root: here },
};

export default config;
