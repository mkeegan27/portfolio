# 4. One npm package per Craft component, versioned with Changesets

- Status: Accepted
- Date: 2026-12-05

## Context

I wrote these components as fun one-offs, without a real intention of building a full design system. Each one solves a small, isolated problem I've run across over the years. They are small and focused rather than a component library, and the goal is for them to be usable and dependable.

## Decision

Publish each Craft component as its own npm package (`@mikekeegan/<name>`), versioned independently with Changesets.

## Why not the alternatives

- **One package for everything:** I don't want anyone to download a full package they don't need, or to worry about frequent updates that are irrelevant to the one component they use.
- **Not publishing:** publishing to npm holds me accountable for production-quality components.

## Consequences

More packages to version and release. I'd merge them if this grows into a fuller component library.
