import { readFileSync } from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { playwright } from "@vitest/browser-playwright";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/**
 * Tests run in a real browser rather than jsdom.
 *
 * What is worth testing here is canvas work — the crop and rotate maths in
 * `editor/engine` — and jsdom has no canvas implementation, so `getContext`
 * returns null and every assertion passes vacuously. A test that cannot fail is
 * worse than no test, so this uses the Playwright Chromium already installed
 * for the toolchain and asserts on real pixels.
 */
const ICON_IMPORT = /from "(@hugeicons-pro\/[^"]+)"/g;
const ICON_MAP_IMPORTS = [
  ...readFileSync("cms/iconMap.ts", "utf8").matchAll(ICON_IMPORT),
  ...readFileSync("cms/filledIconMap.ts", "utf8").matchAll(ICON_IMPORT),
].map((match) => match[1] as string);

/*
 * Tests always run against React's development build.
 *
 * A shell with NODE_ENV=production set makes Vite bundle React's production
 * build, which has no `act` — and every test that renders failed with "act is
 * not a function" before asserting anything, about a hundred of them, looking
 * like a codebase-wide break rather than one stray variable.
 */
process.env.NODE_ENV = "test";

/*
 * A bare `.wasm` import means the file's address, as it does in the app.
 *
 * Next hands back a URL for `import url from "pkg/file.wasm"`. Vite refuses
 * that import unless it ends in `?url`, and Next cannot resolve a package
 * file written with `?url`. So the source keeps the bare import and the tests
 * add the ending here. Without it the Ghostscript worker died while loading
 * and outlining a PDF failed before it began.
 */
const wasmAsUrl = (): Plugin => ({
  enforce: "pre",
  name: "wasm-as-url",
  async resolveId(source, importer) {
    if (!source.endsWith(".wasm")) {
      return null;
    }
    const found = await this.resolve(source, importer, { skipSelf: true });
    return found ? `${found.id}?url` : null;
  },
});

export default defineConfig({
  /*
   * Next's client modules (next/link, next/navigation) read build-time
   * settings off process.env, which next build inlines and a browser test
   * has no such object for: every page test failed on import with "process
   * is not defined". These are the values a plain next build gives them.
   */
  define: {
    "process.env.__NEXT_I18N_SUPPORT": JSON.stringify(false),
    "process.env.__NEXT_ROUTER_BASEPATH": JSON.stringify(""),
    "process.env.__NEXT_TRAILING_SLASH": JSON.stringify(false),
  },
  /*
   * Pre-bundle the dependencies Vite would otherwise discover mid-run.
   *
   * In browser mode a dependency Vite first meets while tests are already
   * executing triggers a re-optimise and a page reload, and every test file
   * in flight at that moment is torn out of the module graph. It reports
   * "0 test" and the run counts it as a failed file — four of them, none of
   * which had anything wrong with them, on a run where every assertion
   * passed. Vitest names the culprits in its warning; this is that list.
   *
   * Listing them here is what vitest itself asks for. It does not change what
   * any test does; it only stops the ground moving under them.
   */
  optimizeDeps: {
    // The PDF reader finds its WebAssembly file beside its own script.
    exclude: ["mupdf"],
    // Everything a test pulls in, named up front. A dependency Vite only
    // discovers mid-run makes it re-bundle and reload the browser, and the
    // tests loading at that moment fail with "Failed to fetch dynamically
    // imported module" — a different file each run.
    include: [
      "@ai-sdk/anthropic",
      "better-auth",
      "better-auth/adapters/drizzle",
      // The client-password plugin's endpoint helpers (api/_lib/clientPassword.ts).
      "better-auth/api",
      "better-auth/plugins",
      "@base-ui/react/accordion",
      "react-dom/server",
      "web-push",
      "@base-ui/react/avatar",
      "@base-ui/react/collapsible",
      "@base-ui/react/context-menu",
      "@base-ui/react/menu",
      "@base-ui/react/popover",
      "@base-ui/react/select",
      "@hugeicons-pro/core-stroke-standard/ExternalLinkIcon",
      "@hugeicons-pro/core-stroke-standard/Facebook01Icon",
      "@hugeicons-pro/core-stroke-standard/InstagramIcon",
      "@hugeicons-pro/core-stroke-standard/NewTwitterIcon",
      "@hugeicons-pro/core-stroke-standard/PinterestIcon",
      "@hugeicons-pro/core-stroke-standard/Share01Icon",
      "@neondatabase/serverless",
      "@okathira/ghostpdl-wasm",
      "@vercel/analytics/react",
      "@vercel/blob",
      "@vercel/speed-insights/react",
      "bcryptjs",
      "dotenv",
      "drizzle-orm",
      "drizzle-orm/neon-http",
      "drizzle-orm/pg-core",
      "drizzle-orm/relations",
      "jsonwebtoken",
      "pdf-lib",
      "posthog-js",
      "next/dynamic",
      "next/link",
      "next/navigation",
      // The contexts the test router fills (_tests/support/nextRouter.tsx):
      // bundled with next/navigation, so both read the same objects.
      "next/dist/shared/lib/app-router-context.shared-runtime",
      "next/dist/shared/lib/hooks-client-context.shared-runtime",
      "sharp",
      "@hugeicons/react",
      // The full library the concept icon picker searches.
      "@hugeicons-pro/core-stroke-standard",
      "@hugeicons-pro/core-solid-standard",
      // Every icon the site's picker offers, read from the map so the list
      // can never fall out of step with it.
      ...ICON_MAP_IMPORTS,
      // Turns a font into WOFF2 for the outlined-type tests; found mid-run
      // otherwise, which reloads the browser and fails whichever test is loading.
      "wawoff2",
      // The client-password plugin's request body schema.
      "zod",
    ],
  },
  // Tailwind must run here too. A test that asks what sits under the pointer
  // is asking about geometry, and without the utilities the control has no
  // size — the checkbox rendered 414x69 instead of 16x16 and every hit test
  // was meaningless.
  plugins: [tailwindcss(), wasmAsUrl()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, ".") },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          browser: {
            enabled: true,
            headless: true,
            instances: [{ browser: "chromium" }],
            provider: playwright(),
            screenshotFailures: false,
          },
          /*
           * Anything that renders a shader cannot be checked here as things stand.
           *
           * The library draws through WebGPU, and Playwright's bundled Chromium has
           * no adapter: `navigator.gpu` exists and `requestAdapter()` resolves null,
           * so every capture comes back blank. Google Chrome does have one — headless
           * included — reached with
           *
           *   provider: playwright({ launchOptions: { channel: "chrome" } })
           *
           * and it needs a secure context, which the localhost origin Vitest already
           * serves from provides and `about:blank` does not. That is not the default
           * because CI installs Chromium rather than Chrome, and because a headless
           * CI machine has no GPU to find either. Switch it on locally to look at a
           * shader; put it back before committing.
           */
          // api/ is in here for the pure helpers the run endpoint leans on — job
          // shaping decides what a run costs and whether a wired style is sent at
          // all, and it fails silently when it is wrong. Those files touch neither
          // the database nor the network, so they run in this browser like any other.
          // config/ is here for the same reason api/ is: these modules are the shared
          // truth both the browser and the functions read, they are dependency-free by
          // construction, and the arithmetic in them — color distance deciding what
          // counts as off-brand — is exactly the kind that fails quietly and in the
          // direction nobody checks.
          exclude: ["**/node_modules/**", "**/*.node.test.ts"],
          // Story and canvas tests render real, animated Chromium surfaces.
          // Parallel files starve their animation frames and make pixel/layout
          // assertions fail depending on which other pages happen to be open.
          fileParallelism: false,
          // Every test lives in _tests/, mirroring the tree it tests.
          include: ["_tests/**/*.test.ts", "_tests/**/*.test.tsx"],
          name: "browser",
        },
      },
      /*
       * The functions that are not pure: the Resend transport and the accept
       * handler. They read process.env, import node:fs through bootstrapEnv
       * and talk to fetch and the database, none of which exists in the
       * browser project above, so they run under Node with those seams
       * stubbed. The file name is the switch: anything ending in
       * `.node.test.ts` lands here and nowhere else.
       */
      {
        extends: true,
        test: {
          environment: "node",
          include: ["_tests/**/*.node.test.ts"],
          name: "node",
        },
      },
    ],
  },
});
