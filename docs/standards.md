# Standards

How this repo is built and what every change has to meet. Decisions with real trade-offs are in [`docs/decisions/`](./decisions/).

## Principles

- If a rule can be checked by a machine, CI checks it.
- Decisions get written down before the code that depends on them.
- I can explain every line in this repo.

## Checks

Every PR runs these, and any failure blocks merge.

- **Types:** strict TypeScript, plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride` and `verbatimModuleSyntax`.
- **Lint and format:** ESLint (`typescript-eslint` strict, `jsx-a11y`, Astro) and Prettier. Warnings count as errors.
- **CSS:** Stylelint. No raw colors, sizes, spacing, radii or durations outside `@mikekeegan/tokens`.
- **Tests:** Vitest and Testing Library for components, Playwright for pages in Chromium, WebKit and Firefox.
- **Accessibility:** axe on every page, in every theme, plus forced colors and reduced motion. Zero violations.
- **Performance:** Lighthouse on mobile. Performance 95+, everything else 100, LCP ≤ 2.0 s, CLS ≤ 0.05, TBT ≤ 100 ms.
- **Weight:** ≤ 30 kB of JS per content page, ≤ 100 kB of fonts, ≤ 3 kB per component (min + gzip, React excluded) unless its size test sets a higher budget and says why. A demo tool may load up to 8 kB more after the page loads, as long as what loads with the page stays under 1.5 kB.
- **Releases:** changes to `packages/` include a changeset.

No `any`, no `@ts-ignore`, no blanket `eslint-disable`. A targeted disable needs a comment saying why. There's no coverage target; every behavior is tested and every bug fix starts with a failing test.

## Layout

```
apps/site/            the Astro site
packages/tokens/      design tokens and theme presets
packages/test-adapter/
packages/craft/<name>/  one component per package
docs/decisions/
```

## Code

- Kebab-case files; `PascalCase.tsx` for React components.
- Named exports only. One entry point per package, plus `/react` for a component's React wrapper. No other barrel files, no deep imports.
- Union types instead of enums. Props types are exported as `<Component>Props`.
- Comments explain why, not what.
- Islands use `client:visible` unless there's a reason written next to them.

## CSS

- Three token tiers: primitives (in `tokens` only), semantic tokens (what components use), component tokens (what consumers override).
- Theme presets only change semantic tokens.
- Component CSS lives in `@layer mikekeegan`, so consumers can override it without `!important`.
- State is styled from ARIA and `data-` attributes, not state classes.
- Logical properties. Container queries for components, media queries for page layout and user preferences.
- Every component handles forced colors and reduced motion.

## Components

A component is done when it has:

- a `WHY.md`: the problem, what existing options get wrong, and the trade-off taken
- a test adapter, with tests written against it
- an SSR render test
- support for keyboard, touch, mouse and pen, checked with VoiceOver and NVDA
- forced colors, reduced motion, and a clean axe run in every theme
- a size under budget

## Tests

- Test what a user or assistive technology can observe. Query by role and name.
- No DOM snapshots.
- Name tests as behaviors: `announces why the button is disabled`.

## PRs and commits

- Every change goes through a PR. `main` is protected, history is linear, squash merge only.
- PR titles follow Conventional Commits.
- Descriptions say what changed and why, and link a decision record if there is one.

## Dependencies

- Components are custom elements with no runtime dependencies ([ADR 7](./decisions/7-custom-element-core.md)). React is an optional peer dependency, for the wrapper only.
- No CSS frameworks, component libraries or CSS-in-JS. Native CSS and tokens are enough here.
- A new dependency needs a reason in its PR.
- Fonts are self-hosted. No third-party scripts.

## AI

I use AI for setup, test ideas, review and research. Decision records, `WHY.md` files, component APIs and site copy are mine. The colophon page on the site says more.
