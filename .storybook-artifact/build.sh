#!/usr/bin/env bash
# Builds the combined-designs Storybook (the stories listed in main.ts) and packs it into one HTML file
# for publishing as an artifact: dist/storybook.html. Takes no arguments, so a single permission
# rule for this script covers every rebuild.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(cd "$here/.." && pwd)"
out="$here/out"
dist="$here/dist"

cd "$repo"
rm -rf "$out"
mkdir -p "$dist"
if ! STORYBOOK_DISABLE_TELEMETRY=1 timeout 500 npx storybook build -c .storybook-artifact -o "$out" \
  --disable-telemetry >"$dist/build.log" 2>&1; then
  tail -40 "$dist/build.log"
  echo "Storybook build failed; full log: $dist/build.log" >&2
  exit 1
fi
python3 -I "$here/inline.py" "$out" "$here/picker.js" "$dist/storybook.html"
echo "Built $dist/storybook.html"
