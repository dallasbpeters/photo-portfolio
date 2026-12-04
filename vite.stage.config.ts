import path from "node:path";
import { defineConfig } from "vite";

/**
 * The published page's copy of the Stage Menu, built from the app's own
 * parts (src/vendor/stageMenu) into the address published pages load:
 * /modules/stage-menu/StageMenu.js. React comes from the page's import map
 * (src/components/review/framerRuntime.ts FRAMER_IMPORTS), so it is left out.
 *
 * Run before the app's build (package.json "build"), which copies public/
 * into the site; the committed output keeps `pnpm dev` working.
 */
export default defineConfig({
  build: {
    emptyOutDir: false,
    lib: {
      entry: path.resolve(import.meta.dirname, "src/vendor/stageMenu/index.js"),
      fileName: () => "StageMenu.js",
      formats: ["es"],
    },
    minify: false,
    outDir: path.resolve(import.meta.dirname, "public/modules/stage-menu"),
    rollupOptions: {
      external: ["react", "react-dom", "react/jsx-runtime", "react-dom/client"],
    },
  },
  logLevel: "warn",
  // Only the module: the app build copies public/ itself.
  publicDir: false,
});
