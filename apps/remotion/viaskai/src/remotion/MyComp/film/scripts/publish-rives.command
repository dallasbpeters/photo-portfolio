#!/bin/zsh
# Double-click to put the Rive animations from Google Drive online (Cloudflare R2, through wrangler)
# and write each link into Airtable. It shows the list and asks once before it changes anything.
#
# The .riv files:   Google Drive > My Drive > Brand Kits > viaskai > Interactive
# The Airtable token comes from Doppler (project photo-portfolio, config prd_dallas). It is never saved.
# The first run lets you pick the Airtable base, table and fields from lists; they are kept in
# ~/.config/viaskai-rives.json. To pick again, run this from Terminal with --setup.

cd "$(dirname "$0")/.." || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

pause() { echo; read -r "?Press Return to close." _; }

for tool in node npx doppler; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "$tool is not installed, so nothing was done."
    pause; exit 1
  fi
done

if ! npx --yes wrangler whoami 2>/dev/null | grep -qi "logged in"; then
  echo "Cloudflare: you are not signed in to wrangler. A browser window opens to sign in."
  npx --yes wrangler login || { echo "Not signed in, so nothing was done."; pause; exit 1; }
fi

doppler run --project photo-portfolio --config prd_dallas -- node scripts/publish-rives.mjs "$@"
pause
