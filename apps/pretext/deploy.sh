#!/bin/sh
set -eu
cd "$(dirname "$0")"
pnpm build
# Keep Vercel's config discovery outside the portfolio checkout.
deployment_dir=$(mktemp -d)
trap 'rm -rf "$deployment_dir"' EXIT
mkdir "$deployment_dir/dist"
cp -R dist/. "$deployment_dir/dist/"
cp -R api server "$deployment_dir/"
# The live kit stylesheet uses code outside api/ and server/: ship it as one
# bundled file in place of its source.
rm "$deployment_dir/api/brand-kit.ts"
../../node_modules/.bin/esbuild api/brand-kit.ts --bundle --platform=node \
  --format=esm --target=node20 --outfile="$deployment_dir/api/brand-kit.js"
cp server/package.json public/vercel.json "$deployment_dir/"
cp tsconfig.server.json "$deployment_dir/tsconfig.json"
cd "$deployment_dir"
vercel deploy --local-config vercel.json --project pretext-review-app --scope dallaspeters --prod --yes
