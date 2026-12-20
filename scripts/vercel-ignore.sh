#!/usr/bin/env bash
# Vercel's Ignored Build Step for the three photo sites (vercel.json).
# Exit 0 skips the build; exit 1 builds.
#
# Builds only when something a site is made from changed since the last
# deployment that succeeded, not just since the commit before: one push can
# hold many commits, and Vercel builds only its last one.
# Tests, the other apps (each its own Vercel project), the desktop app,
# notes and API docs never reach a photo site.
# When the earlier commit can't be found (a shallow clone), it builds.

base="${VERCEL_GIT_PREVIOUS_SHA:-HEAD^}"
if ! git cat-file -e "${base}^{commit}" 2>/dev/null; then
  echo "No earlier deployment to compare with: building."
  exit 1
fi

if git diff --quiet "$base" HEAD -- . \
  ':(exclude)_tests' \
  ':(exclude)apps' \
  ':(exclude)agents' \
  ':(exclude)electron' \
  ':(exclude)electron-builder.yml' \
  ':(exclude)docs' \
  ':(exclude)bruno' \
  ':(exclude).rm-vault' \
  ':(exclude).codegraph' \
  ':(exclude)*.md' \
  ':(exclude)**/*.md'; then
  echo "Nothing a site is made from changed since $base: skipping."
  exit 0
fi

echo "Site files changed since $base: building."
exit 1
