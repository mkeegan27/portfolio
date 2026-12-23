# Releasing

Packages in `packages/` publish to npm under `@mikekeegan`. Nobody publishes by hand, and there's no npm token in the repo.

1. A PR that changes a package includes a changeset (`pnpm changeset`). CI fails without one.
2. When changesets land on `main`, [`release.yml`](../.github/workflows/release.yml) opens or updates a `chore: version packages` PR with the new versions and changelogs, and starts CI on it.
3. Merging that PR publishes the new versions through npm trusted publishing, with provenance, then tags them and creates GitHub releases.

The publish job only uploads tarballs that an earlier job built and packed without any write access. `pnpm check:packages` runs the same pack in CI on every PR and checks the result with publint and are-the-types-wrong.

## A brand-new package

npm only lets a package trust `release.yml` once the package exists, so each new package is published once by [`first-publish.yml`](../.github/workflows/first-publish.yml), before its version PR is merged:

1. On npmjs.com, create a granular access token: read and write, only the `@mikekeegan` scope, expiring in 7 days, with **Bypass two-factor authentication** ticked (npm refuses a publish from CI otherwise). Save it as the `NPM_TOKEN` secret of the `npm-first-publish` environment (Settings → Environments).
2. Actions → First publish → Run workflow, with the package name. It publishes the version on `main` (usually `0.0.0`).
3. On the package's npm page: Settings → Trusted publisher → GitHub Actions. Owner `mkeegan27`, repository `portfolio`, workflow `release.yml`, environment `npm`. Under Allowed actions, tick `npm publish`: npm only allows `npm stage publish` by default, and the release then fails with `403 OIDC permission denied for this action`.
4. Same page, Publishing access: require two-factor authentication and disallow tokens.
5. Delete the `NPM_TOKEN` secret and the token on npm.
