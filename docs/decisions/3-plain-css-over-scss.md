# 3. Plain CSS with tokens over SCSS

- Status: Accepted
- Date: 2026-12-05

## Context

The site is small, and I want easy retheming at runtime: the theme presets restyle the whole site, demos included.

## Decision

Write plain CSS, with design tokens as CSS custom properties. No preprocessor.

## Why not the alternatives

- **SCSS:** great for larger apps that need more functionality, like mixins and functions, and great for full design systems. But its variables are resolved at build time, which would make full-app retheming at runtime cumbersome here. That problem is worth solving for a large web app; for my use case, plain CSS keeps it a lot simpler.

  CSS is also more conducive to wide adoptability, since it doesn't require any build step like SCSS does. One of the goals of my components is to survive being used by many teams.

## Consequences

I miss mixins. I'd only add a preprocessor back if there were a whole design system and multiple full-page layout templates that needed that kind of reuse. In other words, not any time soon for this site.
