# Pretext review app

This independent React/Vite project powers the interactive workspace on the Pretex[t] review. The components in `src/kit` come from the Pretex[t] kit's React and CSS exports in `docs/site/components/pretex-t.mdx`. They are local code and can be edited here. The five stages use example data. File selection retains filenames in memory for the current visit.

## Local development

From this directory, package the shared overlay from a built copy of the prototypes repo. Set `OVERLAY_DIR` to its `packages/dev-overlay` directory.

```sh
mkdir -p .local
npm pack --ignore-scripts --pack-destination .local "$OVERLAY_DIR"
pnpm install --frozen-lockfile
pnpm dev
```

Use the question mark in the app header or open `/?dev=1` to inspect components. Alt enables inspection, clicking pins an element, T opens tokens, and Escape closes the tools.

## Deploy

Run `sh deploy.sh` here with the Vercel CLI signed into the Dallas team. The script builds locally and deploys the static bundle to the separate `pretext-review-app` project. The shared dev package, local source inspector and source files stay out of the deployment.
