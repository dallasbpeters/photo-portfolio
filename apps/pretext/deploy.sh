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
cp server/package.json public/vercel.json "$deployment_dir/"
cp tsconfig.server.json "$deployment_dir/tsconfig.json"
cd "$deployment_dir"
vercel deploy --local-config vercel.json --project pretext-review-app --scope dallaspeters --prod --yes
