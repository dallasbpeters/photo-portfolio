import { createRequire } from "node:module";
import type { NextConfig } from "next";

const require = createRequire(import.meta.url);

const config: NextConfig = {
  env: {
    NEXT_PUBLIC_AFFINITY_BRIDGE_ORIGIN:
      process.env.NEXT_PUBLIC_AFFINITY_BRIDGE_ORIGIN ??
      process.env.VITE_AFFINITY_BRIDGE_ORIGIN ??
      "",
    NEXT_PUBLIC_AGENTATION_ENDPOINT:
      process.env.NEXT_PUBLIC_AGENTATION_ENDPOINT ??
      process.env.VITE_AGENTATION_ENDPOINT ??
      "",
    NEXT_PUBLIC_API_BASE_URL:
      process.env.NEXT_PUBLIC_API_BASE_URL ??
      process.env.VITE_API_BASE_URL ??
      "",
    NEXT_PUBLIC_GOOGLE_CLIENT_ID:
      process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ??
      process.env.VITE_GOOGLE_CLIENT_ID ??
      "",
    NEXT_PUBLIC_NEON_AUTH_URL:
      process.env.NEXT_PUBLIC_NEON_AUTH_URL ??
      process.env.VITE_NEON_AUTH_URL ??
      "",
    NEXT_PUBLIC_POSTHOG_HOST:
      process.env.NEXT_PUBLIC_POSTHOG_HOST ??
      process.env.VITE_POSTHOG_HOST ??
      "",
    NEXT_PUBLIC_POSTHOG_KEY:
      process.env.NEXT_PUBLIC_POSTHOG_KEY ?? process.env.VITE_POSTHOG_KEY ?? "",
    NEXT_PUBLIC_POSTHOG_UI_HOST:
      process.env.NEXT_PUBLIC_POSTHOG_UI_HOST ??
      process.env.VITE_POSTHOG_UI_HOST ??
      "",
    NEXT_PUBLIC_SITE:
      process.env.NEXT_PUBLIC_SITE ??
      process.env.SITE ??
      process.env.VITE_SITE ??
      "",
  },
  images: {
    remotePatterns: [
      { hostname: "*.public.blob.vercel-storage.com", protocol: "https" },
      { hostname: "images.unsplash.com", protocol: "https" },
      { hostname: "picsum.photos", protocol: "https" },
      { hostname: "fastly.picsum.photos", protocol: "https" },
      { hostname: "i.pinimg.com", protocol: "https" },
    ],
  },
  rewrites: async () =>
    process.env.NODE_ENV === "development"
      ? [
          {
            destination: "http://127.0.0.1:3007/api/:path*",
            source: "/api/:path*",
          },
        ]
      : [],
  turbopack: {
    resolveAlias: {
      "@okathira/ghostpdl-wasm/gs.wasm": require.resolve(
        "@okathira/ghostpdl-wasm/gs.wasm"
      ),
      canvas: { browser: false },
      jsdom: false,
      module: { browser: false },
      "node:fs": { browser: false },
      "node:https": { browser: false },
      paper: require.resolve("paper/dist/paper-core.js"),
    },
    resolveExtensions: [
      ".tsx",
      ".ts",
      ".jsx",
      ".js",
      ".mjs",
      ".cjs",
      ".json",
      ".wasm",
      ".css",
    ],
    rules: {
      "*": [
        {
          condition: { query: /[?&]url(?:[=&]|$)/ },
          type: "asset",
        },
        {
          condition: { query: /[?&](?:raw|inline)(?:[=&]|$)/ },
          type: "text",
        },
      ],
    },
  },
  typescript: { tsconfigPath: "tsconfig.next.json" },
};

export default config;
