# mikekeegan.com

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

| Command             | What it does                                           |
| ------------------- | ------------------------------------------------------ |
| `pnpm lint`         | ESLint and Stylelint, warnings fail                    |
| `pnpm format:check` | Prettier                                               |
| `pnpm typecheck`    | `tsc` per package, `astro check` for the site          |
| `pnpm test`         | Vitest                                                 |
| `pnpm build`        | Builds the site to `apps/site/dist`                    |
| `pnpm test:e2e`     | Playwright and axe against the build, in three engines |
| `pnpm lighthouse`   | Lighthouse CI against the build, with budgets          |
| `pnpm changeset`    | Records a release note for a package change            |
