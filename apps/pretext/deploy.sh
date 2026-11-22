#!/bin/sh
set -eu
cd "$(dirname "$0")"
pnpm build
# Keep Vercel's config discovery outside the portfolio checkout.
deployment_dir=$(mktemp -d)
trap 'rm -rf "$deployment_dir"' EXIT
cp -R dist/. "$deployment_dir/"
cd "$deployment_dir"
vercel deploy --local-config vercel.json --project pretext-review-app --scope dallaspeters --prod --yes
