# Craft

One folder per component, and each folder is its own npm package, `@mikekeegan/<name>`. See [ADR 4](../../docs/decisions/4-one-package-per-component.md) and the component checklist in [the standards](../../docs/standards.md#components).

```
<name>/
  src/
    <Name>.tsx
    <name>.css
    adapter.ts
    index.ts      the package's only entry point
  test/
  WHY.md
  README.md
  package.json
```

## What npm gets

Inside this repo, `exports` point at `src/`, so the site and tests use the source with no build step. `publishConfig.exports` swaps in `dist/` when a package is packed, and `pnpm build` fills it:

- `dist/index.js` and `dist/react.js`: unminified ES modules with React left as an import, plus `.d.ts` files from `tsconfig.build.json`
- `dist/<name>.js`: one minified file that defines the element, for a `<script type="module">` tag on a page with no build step

Relative imports in `src/` end in `.js` so the published types resolve under Node's ESM rules; `tsconfig.build.json` checks that. Release steps are in [`docs/releasing.md`](../../docs/releasing.md).
