import type { NextConfig } from "next";

const config: NextConfig = {
  headers: async () => [
    {
      headers: [
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Frame-Options", value: "DENY" },
      ],
      source: "/(.*)",
    },
  ],
  images: {
    remotePatterns: [
      { hostname: "*.public.blob.vercel-storage.com", protocol: "https" },
    ],
  },
};

export default config;
