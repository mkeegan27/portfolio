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
    # Only entry points with types: CSS files and the self-defining <script> bundle have none.
    entrypoints=$(tar -xOzf "$tarball" package/package.json |
      jq -r '.exports | to_entries[] | select(.value | type == "object" and has("types")) | .key')
    if [ -n "$entrypoints" ]; then
      # ESM only, on purpose: Baseline browsers and current Node load it, so no CommonJS build.
      # shellcheck disable=SC2086 # one argument per entry point
      pnpm exec attw "$tarball" --profile esm-only --entrypoints $entrypoints
    fi
  done
