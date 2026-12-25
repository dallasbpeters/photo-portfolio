import { rmSync } from "node:fs";
import { build, context } from "esbuild";

const STATIC_FONT_SHEETS = /(?:^|\/)staticFontSheets(?:\.ts)?$/;
const ANY_MODULE = /.*/;

const options = {
  assetNames: "assets/[name]-[hash]",
  bundle: true,
  entryNames: "runtime",
  entryPoints: ["boards/io/hyperframes/runtime.ts"],
  format: "esm",
  loader: { ".woff": "file", ".woff2": "file" },
  outdir: "public/modules/studio-runtime",
  platform: "browser",
  plugins: [
    {
      name: "studio-runtime-fonts",
      setup(pluginBuild) {
        pluginBuild.onResolve({ filter: STATIC_FONT_SHEETS }, () => ({
          namespace: "studio-runtime-fonts",
          path: "staticFontSheets",
        }));
        pluginBuild.onLoad(
          { filter: ANY_MODULE, namespace: "studio-runtime-fonts" },
          () => ({
            contents:
              "export const STATIC_ITALICS = {}; export const STATIC_STYLESHEETS = {};",
            loader: "js",
          })
        );
      },
    },
  ],
};

rmSync("public/modules/studio-runtime", { force: true, recursive: true });

if (process.argv.includes("--watch")) {
  const buildContext = await context(options);
  await buildContext.watch();
} else {
  await build(options);
}
