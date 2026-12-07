# 1. Record decisions as ADRs

- Status: Accepted
- Date: 2026-12-05

## Context

Decisions are hardest to change when nobody remembers why they were made. When it's time to replace something, it's difficult to track someone down or reconstruct the original reasoning.

## Decision

Record every decision that someone could reasonably have made differently as a short ADR in `docs/decisions/`.

## Why not the alternatives

- **Code comments:** too freeform and dependent on the author, and easy to misinterpret.
- **PR descriptions:** they rely on following a format that's tedious and adds too much friction for routine changes.
- **A wiki:** overkill for a project this size.

## Consequences

Reversing a decision gets easier. If the reasoning is written down, I can move confidently once the circumstances are known to be different.

The cost is the time it takes to write decisions out. I can afford it because AI makes code cheaper to produce, and these records guide AI to generate code the way I want. It's a step toward a different way of building: spec- and product-driven, with the code as the cheap part.
