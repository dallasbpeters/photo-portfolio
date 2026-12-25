import { createRequire } from "node:module";
import type { NextConfig } from "next";
import {
  OPTIMIZER_DEVICE_SIZES,
  OPTIMIZER_IMAGE_SIZES,
  OPTIMIZER_QUALITIES,
  OPTIMIZER_REMOTE_HOSTS,
} from "./config/imageOptimizer";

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
    // Which deploy this is, for the "new version is out" notice
    // (hooks/useNewVersion.ts). Empty in development.
    NEXT_PUBLIC_BUILD_ID:
      process.env.VERCEL_DEPLOYMENT_ID ??
      process.env.VERCEL_GIT_COMMIT_SHA ??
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
  // The optimizer behind /_vercel/image (components/OptimizedImage.tsx and
  // api/_lib/shareCard.ts build those URLs) reads these under the Next preset; they
  // were in vercel.json while the site was a Vite build.
  images: {
    deviceSizes: OPTIMIZER_DEVICE_SIZES,
    formats: ["image/avif", "image/webp"],
    imageSizes: OPTIMIZER_IMAGE_SIZES,
    minimumCacheTTL: 2_678_400,
    qualities: OPTIMIZER_QUALITIES,
    remotePatterns: OPTIMIZER_REMOTE_HOSTS.map((hostname) => ({
      hostname,
      protocol: "https" as const,
    })),
  },
  poweredByHeader: false,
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
      "*.wasm": { type: "asset" },
    },
  },
  typescript: { tsconfigPath: "tsconfig.next.json" },
};

export default config;
