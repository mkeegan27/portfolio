# 6. Inline the CSS while it's small

- Status: Accepted
- Date: 2026-12-07

## Decision

I decided to inline the CSS while it's small (2kB at the time of writing this) to optimize initial page loads and avoid any layout shift.

## Trade-offs

The tradeoff here is that there's no CSS caching across pages, so each initial load is slightly larger, but it avoids needing to make multiple requests and the potential for flashes of content without CSS. For a site with as little CSS as this has, it's worth the tradeoff for now.

## Consequences

If the CSS grows to about 20kB, I would reevaluate this decision.
