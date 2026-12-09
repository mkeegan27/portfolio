# 7. Craft components start as custom elements, with React as a wrapper

- Status: Accepted
- Date: 2026-12-09

## Context

Teams that care about this sort of thing usually have the resources to build their own equivalent. The more important a form is, the wonkier its UX seems to be. Government forms are the clearest case. Maybe that's because users have no other choice, so being unintuitive costs nothing. Those sites also rarely make tech updates, keep things very simple and need full accessibility, and most of them don't run React.

## Decision

Build each Craft component's core as a custom element around plain HTML, with no React or other JS library. React gets a thin wrapper on top.

## Why not the alternatives

- **React only:** limits adoption to teams already on React, who are the ones most able to build this themselves.

## Consequences

The goal is lowering the effort it takes to make a beautiful UI, so the base has to work in a plain HTML page. React is no longer the assumed runtime for Craft components; standards.md changes to match.
