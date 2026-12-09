#!/usr/bin/env bash
# Packs every public package the way a release does, then checks the tarball a consumer would
# install: publint for package.json mistakes, are-the-types-wrong for types that don't resolve.
set -euo pipefail

out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT

pnpm -r ls --depth -1 --json |
  jq -r '.[] | select(.private | not) | .path' |
  while read -r dir; do
    tarball=$(cd "$dir" && pnpm pack --pack-destination "$out" --json | jq -r .filename)
    echo "Checking $(basename "$tarball")"
    pnpm exec publint run "$tarball" --strict
    # CSS-only packages have no types to check.
    if tar -xOzf "$tarball" package/package.json | jq -e '[.. | .types? // empty] | length > 0' > /dev/null; then
      # ESM only, on purpose: Baseline browsers and Node 20+ load it, so no CommonJS build.
      pnpm exec attw "$tarball" --profile esm-only
    fi
  done
