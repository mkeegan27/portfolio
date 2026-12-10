# Agents

Read [`docs/standards.md`](docs/standards.md) and the records in [`docs/decisions/`](docs/decisions/) before changing anything. The lint, type and test setup enforces most of them; run these before calling a change done:

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e
```

A change that affects how any page looks also needs `pnpm test:themes:docker` (Docker required), and `pnpm test:themes:docker --update-snapshots` to accept the new look.

Decision records, `WHY.md` files, component APIs and site copy are written by Mike. Don't draft them.
