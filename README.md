# mikekeegan.com

![Status: work in progress](https://img.shields.io/badge/status-work%20in%20progress-orange) [![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/mkeegan27/portfolio/badge)](https://scorecard.dev/viewer/?uri=github.com/mkeegan27/portfolio)

> [!NOTE]
> Work in progress. The site is live but hidden from search engines for now.

My portfolio site and the Craft components it shows off. How it's built and why: [`docs/standards.md`](docs/standards.md) and [`docs/decisions/`](docs/decisions/).

```
apps/site/               the Astro site
packages/tokens/         @mikekeegan/tokens: design tokens and theme presets
packages/test-adapter/   @mikekeegan/test-adapter: the shared test adapter type
packages/craft/<name>/   one component per package
docs/decisions/          decision records
```

## Develop

Needs Node 24 and pnpm.

```bash
pnpm install
pnpm dev
```

| Command               | What it does                                                                |
| --------------------- | --------------------------------------------------------------------------- |
| `pnpm lint`           | ESLint and Stylelint, warnings fail                                         |
| `pnpm format:check`   | Prettier                                                                    |
| `pnpm typecheck`      | `tsc` per package, `astro check` for the site                               |
| `pnpm test`           | Vitest                                                                      |
| `pnpm build`          | Builds the site to `apps/site/dist`                                         |
| `pnpm test:e2e`       | Playwright and axe against the build, in three engines                      |
| `pnpm lighthouse`     | Lighthouse on every page and theme, mobile and desktop, against the budgets |
| `pnpm changeset`      | Records a release note for a package change                                 |
| `pnpm check:packages` | Packs each public package and checks what npm would get                     |

## Release

Merging the `chore: version packages` PR publishes changed packages to npm, with provenance. See [`docs/releasing.md`](docs/releasing.md).

## Deploy

CI deploys to Cloudflare Workers (static assets only) once every check passes: `main` goes to [mikekeegan.com](https://mikekeegan.com), and each PR gets a preview on `workers.dev`, linked from the PR's deployments. Before deploying, the job runs Lighthouse on the built home page, publishes the report at `/lighthouse` and writes the performance score into the footer. If that run fails, the footer leaves the score out.

The site is hidden from search engines until launch by the first rule in [`apps/site/public/_headers`](apps/site/public/_headers).
