#!/bin/sh
# Checks the shared design kit (webroot/kit) against its manifest.
#
# The kit is copied byte for byte between NextZygisk, NextWheel and NextSUSFS, and
# kit/MANIFEST.sha256 is the contract between them: the same manifest must pass in
# every repository. This script fails when a kit file changed, is missing, or was
# added without updating the manifest, and when a kit text file mentions a tool
# (tool specific values belong in the tool's own files, never in kit/).
#
#   sh .github/scripts/kit-check.sh <kit dir>            # verify
#   sh .github/scripts/kit-check.sh <kit dir> --update   # rewrite the manifest
set -eu

KIT=${1:-webroot/kit}
MODE=${2:-}
MANIFEST=MANIFEST.sha256

if command -v sha256sum >/dev/null 2>&1; then
  SHA="sha256sum"
else
  SHA="shasum -a 256"
fi

fail() {
  echo "kit-check: $1" >&2
  exit 1
}

[ -d "$KIT" ] || fail "no kit directory at $KIT"
cd "$KIT"

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

find . -type f ! -name "$MANIFEST" | sed 's|^\./||' | LC_ALL=C sort > "$TMP/files"

if [ "$MODE" = "--update" ]; then
  : > "$MANIFEST"
  while IFS= read -r file; do
    $SHA "$file" >> "$MANIFEST"
  done < "$TMP/files"
  echo "kit-check: wrote $KIT/$MANIFEST ($(wc -l < "$MANIFEST" | tr -d ' ') files)"
  exit 0
fi

[ -f "$MANIFEST" ] || fail "missing $KIT/$MANIFEST (run with --update to create it)"

# INFO: Every listed file exists with the listed hash.
$SHA -c --quiet "$MANIFEST" || fail "kit files differ from $MANIFEST"

# INFO: No file was added to (or left out of) the manifest.
sed 's/^[0-9a-f]*  //' "$MANIFEST" | LC_ALL=C sort > "$TMP/listed"
if ! cmp -s "$TMP/files" "$TMP/listed"; then
  diff "$TMP/listed" "$TMP/files" >&2 || true
  fail "kit file list differs from $MANIFEST"
fi

# INFO: Shared files must stay tool neutral.
if grep -rIl -i -E 'zygisk|wheel|susfs' --exclude="$MANIFEST" . > "$TMP/named"; then
  cat "$TMP/named" >&2
  fail "kit files mention a tool; move tool specific values to the tool's own files"
fi

echo "kit-check: OK ($(wc -l < "$MANIFEST" | tr -d ' ') files match $MANIFEST)"
