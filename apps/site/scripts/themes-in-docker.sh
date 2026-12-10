#!/usr/bin/env bash
# Runs the theme matrix (screenshots and axe) in the Playwright Docker image, the same way CI does.
# Fonts and anti-aliasing differ between operating systems, so screenshots only compare reliably
# when the baselines and the run both come from this image.
#
#   pnpm test:themes:docker                       compare against the baselines
#   pnpm test:themes:docker --update-snapshots    rewrite them
#
# Extra arguments go to `playwright test`.
set -euo pipefail

root=$(git rev-parse --show-toplevel)
site="$root/apps/site"
# The image's browsers have to match the installed Playwright, so its tag comes from package.json.
version=$(node -p "require('$site/package.json').devDependencies['@playwright/test']")
pnpm_version=$(node -p "require('$root/package.json').packageManager.split('@')[1]")

docker run --rm --init --ipc=host \
  --volume "$root:/repo" \
  --env "PNPM_VERSION=$pnpm_version" \
  "mcr.microsoft.com/playwright:v$version-noble" \
  bash -euo pipefail -c '
    # Work on a copy: the host'\''s node_modules hold binaries for the host'\''s platform.
    mkdir /work
    tar -C /repo --exclude=node_modules --exclude=.git --exclude=dist --exclude=.astro \
      --exclude=test-results --exclude=playwright-report -cf - . | tar -C /work -xf -
    cd /work
    npm install --global --silent "pnpm@$PNPM_VERSION"
    pnpm install --frozen-lockfile --reporter=silent
    # Fixed build facts, so every run renders the same footer.
    GITHUB_RUN_NUMBER=1 GITHUB_SHA=0000000000000000000000000000000000000000 pnpm build
    cd apps/site
    status=0
    CI=true SCREENSHOTS=on pnpm exec playwright test --project themes-desktop themes-mobile \
      --reporter=list "$@" || status=$?
    rm -rf /repo/apps/site/e2e/screenshots /repo/apps/site/test-results
    if [ -d e2e/screenshots ]; then cp -r e2e/screenshots /repo/apps/site/e2e/; fi
    if [ -d test-results ]; then cp -r test-results /repo/apps/site/; fi
    exit "$status"
  ' -- "$@"
