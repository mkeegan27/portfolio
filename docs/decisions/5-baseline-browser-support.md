# 5. Browser support is Baseline Widely Available

- Status: Accepted
- Date: 2026-12-05

## Context

I want the site to be readable and fast for the largest share of people possible. I've mostly worked on auth-gated web apps, so this is a different kind of project: one that cares more about SEO and wide support.

## Decision

Target Baseline Widely Available: features that have worked across all major browsers for at least 30 months. The browserslist config and the lint rules follow it.

## Why not the alternatives

- **Baseline Newly Available:** more cutting-edge, but reaches fewer people.
- **"Last 2 versions" or "modern browsers":** vague, and not tied to a public, dated definition.

## Consequences

I'll wait on some nifty features, but for a simple portfolio site, I'll live.
