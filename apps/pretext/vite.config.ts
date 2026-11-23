import { resolve } from "node:path";
import { devOverlaySourcePlugin } from "@rolemodel/dev-overlay/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

import { pretextBrandKit } from "./scripts/brand-kit.ts";
import { localAuth } from "./scripts/local-auth.ts";

export default defineConfig(({ mode }) => ({
  css: { devSourcemap: true },
  optimizeDeps: { include: ["pdfjs-dist"] },
  plugins: [
    pretextBrandKit(loadEnv(mode, process.cwd(), "DOCS_").DOCS_FEED_KEY),
    localAuth(
      resolve(".local/auth"),
      loadEnv(mode, process.cwd(), ["RESEND_", "PRETEXT_"])
    ),
    react(),
    devOverlaySourcePlugin({ sourceRoot: "src" }),
  ],
  server: {
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.local/**"],
    },
  },
}));
