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
