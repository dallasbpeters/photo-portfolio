#!/bin/sh
# Pretext deploys itself on every push to main: the pretext-review-app
# project is linked to GitHub with apps/pretext as its Root Directory, and
# apps/pretext/vercel.json holds the build. Run this only to deploy what is in
# the working tree without pushing. Vercel builds it the same way a push does.
set -eu
cd "$(dirname "$0")/../.."
vercel deploy --project pretext-review-app --scope dallaspeters --prod --yes
